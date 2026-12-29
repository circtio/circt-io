# frozen_string_literal: true

# Run the code readers copy. Default mode needs a workspace and stock Ruby.
# --compiled includes the bundle, CLI-side APIs and pinned compiler.
# --native also runs sessions that need the built simulation engines.
require 'json'
require 'open3'
require 'rbconfig'
require 'tmpdir'

LEVELS = %w[minimal compiled native].freeze
level = ARGV.empty? ? 'minimal' : ARGV.shift.delete_prefix('--')
abort "Usage: ruby site/test-docs.rb [--compiled|--native]" unless LEVELS.include?(level) && ARGV.empty?
root = File.expand_path('..', __dir__)
Dir.chdir(root)
web = ENV.fetch('CIRCT_WEB', '../circt-workspace/packages/circt-web')
workspace = File.expand_path('../..', web)
lib = File.join(workspace, 'lib')
abort "Missing workspace at #{workspace}" unless File.file?(File.join(lib, 'circt/dsl.rb'))

docs = File.join(workspace, 'packages/circt-docs/docs/public')
required = %w[
  introduction/migration installation/ruby-sdk
  architecture/artifacts architecture/custom-frontends architecture/backend-plugins
  tools/index tools/cli tools/debugging tools/diagrams tools/embedding tools/desktop tools/verification
  showcase/ao486 showcase/sparc64
  reference/index reference/ruby-dsl reference/components reference/compiler reference/import
  reference/export reference/simulation reference/gate-level reference/performance reference/cli
  reference/debugging reference/diagrams reference/web-simulator
  reference/cpu8 reference/mos-6502 reference/apple-ii reference/game-boy reference/risc-v
]
missing = required.reject { |name| File.file?("#{docs}/#{name}.md") }
abort "Missing guides: #{missing.join(', ')}" unless missing.empty?

# Compare the published pin reference with the actual SDK. A table row
# may group components with identical interfaces.
def check_ports(path, lib)
  ENV['RHDL_MINIMAL_RUNTIME'] = '1'
  $LOAD_PATH.unshift(lib)
  require 'circt/components'
  expected = {}
  CIRCT::HDL.constants(false).each do |name|
    part = CIRCT::HDL.const_get(name)
    next unless part.respond_to?(:_ports) && part._ports.any?

    expected[name.to_s] = %i[in out].map do |direction|
      part._ports.select { |pin| pin.direction == direction }.map do |pin|
        pin.width == 1 ? pin.name.to_s : "#{pin.name}:#{pin.width}"
      end
    end
  end
  count = expected.size
  File.foreach(path).with_index(1) do |line, number|
    next unless line.start_with?('| `')

    names, *pins = line.strip.split('|').drop(1).map { |cell| cell.delete('`').split }
    names.each do |name|
      actual = expected.delete(name)
      abort "#{path}:#{number} #{name}: expected #{actual.inspect}, found #{pins.inspect}" unless actual == pins
    end
  end
  abort "#{path}: missing #{expected.keys.sort.join(', ')}" unless expected.empty?
  count
end

# Check against the real catalog if widgets are built. A Ruby-only checkout
# can still run all SDK examples without installing the browser toolchain.
catalog_path = File.join(web, 'dist/embed/v1/catalog.json')
catalog = {}
if File.file?(catalog_path)
  guide = File.read("#{docs}/tools/embedding.md")
  summary = guide.split("## Circuit catalog\n").fetch(1).split("\n## ").first
  examples = guide.split("## Reproduce a chapter checkpoint\n").fetch(1).split("\n## ").first
  JSON.parse(File.read(catalog_path)).each do |entry|
    demo = entry.fetch('demo')
    presets = entry.fetch('presets').keys
    catalog[demo] = presets
    row = summary.lines.find { |line| line.start_with?("| `#{demo}` |") }
    abort "Missing embed guide for #{demo}" unless row
    programs = entry.fetch('programs')
    (presets - programs.map { |p| p.fetch('preset') }).each do |name|
      abort "Missing #{demo} preset #{name}" unless row.include?("`#{name}`")
    end
    programs.each do |program|
      preset = program.fetch('preset')
      line = examples.lines.find { |text| text.start_with?("| `#{demo}` | `#{preset}` |") }
      abort "Missing checkpoint example for #{demo}/#{preset}" unless line
      id = line.split('|').fetch(3).delete('`').strip
      point = program.fetch('checkpoints').find { |p| p.fetch('id') == id }
      abort "Incorrect time in #{line}" unless point && line.include?("#{point.fetch('tick')}]")
    end
  end
end

# Ruby blocks run from a clean directory for each article. Blocks may save a
# class for a following require_relative by putting its filename on line one.
def run_code(path, program, mode, level, workspace, dir)
  filename = program[/\A# ([\w-]+\.rb)$/, 1] || 'example.rb'
  File.write(File.join(dir, filename), program)
  env = { 'RUBYOPT' => nil, 'BUNDLE_GEMFILE' => nil, 'RHDL_MINIMAL_RUNTIME' => nil, 'CIRCT_WORKSPACE' => workspace }
  selected = LEVELS.index(mode) <= LEVELS.index(level)
  if !selected
    command = [RbConfig.ruby, '-c']
  elsif mode == 'minimal'
    env['RHDL_MINIMAL_RUNTIME'] = '1'
    command = [RbConfig.ruby, '--disable-gems']
  else
    env['BUNDLE_GEMFILE'] = File.join(workspace, 'Gemfile')
    command = %w[bundle exec ruby]
  end
  command.concat(['-I', File.join(workspace, 'lib'), filename])
  output, status = Open3.capture2e(env, *command, chdir: dir)
  abort "#{path} (#{filename}, #{mode}) failed\n#{output}" unless status.success?
  selected
end

ran = 0
checked = 0
guides = Dir["#{docs}/**/*.md", 'quartz/content/blog/*.md']
guides.sort.each do |path|
  body = File.read(path)
  abort "Obsolete or non-Ruby example in #{path}" if body.match?(
    /gem install rhdl|rhdl new |RHDL::Codegen::Structure|Codegen\.gate_level|circt-(?:js|rs)(?:[-\/#]|\b)|^```(?:rust|js|python|javascript|typescript|scala)\b/
  )
  unless catalog.empty?
    body.scan(/data-lab="([^"]+)"(?: data-preset="([^"]+)")?/) do |demo, preset|
      abort "Unknown lab #{demo} in #{path}" unless catalog.key?(demo)
      abort "Unknown #{demo} preset #{preset} in #{path}" if preset && !catalog[demo].include?(preset)
    end
  end
  blocks = body.scan(/(?:<!-- test:(\w+) -->\n)?^```ruby\n(.*?)^```$/m)
  abort "Unchecked Ruby block in #{path}" unless body.scan(/^```ruby\b/).size == blocks.size
  next if blocks.empty?

  Dir.mktmpdir('circt-docs-') do |dir|
    blocks.each do |mode, code|
      mode ||= 'minimal'
      abort "Unknown check #{mode.inspect} in #{path}" unless LEVELS.include?(mode)
      checked += 1
      ran += 1 if run_code(path, code, mode, level, workspace, dir)
    end
  end
end
parts = check_ports("#{docs}/components/index.md", lib)
puts "Checked #{parts} component interfaces and #{catalog.size} built widget definitions."
puts "Verified #{guides.size} Markdown pages. Ran #{ran} Ruby examples, syntax-checked #{checked - ran} more."
