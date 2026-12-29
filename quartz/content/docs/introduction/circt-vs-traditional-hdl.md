---
title: "Ruby and Verilog interoperability"
tags:
  - introduction
  - comparison
---

A one-bit multiplexer has two data inputs and one select input. Run all eight input combinations before and after converting the Ruby design to Verilog and back. A reversed data port or inverted select bit fails this test.

## Define and test the multiplexer

Save this as `choose.rb` at the [workspace root](../installation/getting-started). The same method tests either the original component or a component raised from imported hardware.

```ruby
# choose.rb
require 'circt/dsl'

class Choose < CIRCT::Component
  input :select_b
  input :a
  input :b
  output :y
  behavior { y <= mux(select_b, b, a) }
end

def check_selector(component)
  dut = component.new('choice')
  [0, 1].repeated_permutation(3) do |select_b, a, b|
    dut.set_input(:select_b, select_b)
    dut.set_input(:a, a)
    dut.set_input(:b, b)
    dut.propagate
    expected = select_b == 1 ? b : a
    raise [select_b, a, b].inspect unless dut.get_output(:y) == expected
  end
end

check_selector(Choose)
```

Inside `behavior`, `mux` builds logic with two data paths. In the testbench, the Ruby conditional selects the expected value for one concrete input. A Ruby conditional over a signal object would test the object's truthiness during elaboration.

## Export Verilog and regenerate Ruby

After [installing the compiler](../installation/dev-environment), save this second program as `round_trip.rb` beside `choose.rb`. Run `bundle exec ruby round_trip.rb`. It writes `choice.v` in the working directory. Use a fresh directory if you already have a file with that name.

<!-- test:compiled -->
```ruby
require_relative 'choose'
require 'circt/import'
require 'circt/raise'

original = CIRCT.compile(Choose, frontend: :ruby, top: 'Choose')
File.write('choice.v', CIRCT::Codegen.verilog(original))
imported = CIRCT.compile('choice.v', frontend: :systemverilog, top: 'Choose')
raised = CIRCT::Raise.to_components(imported.mlir, top: 'Choose', strict: true)
raise 'Could not raise selector' unless raised.success?
check_selector(raised.components.fetch('Choose'))
puts '8 input combinations passed'
```

## Check the regenerated component

The exported file contains a module, ports and selection logic. `circt-verilog` reads it back into hardware MLIR. **Raising** converts supported operations into Ruby classes you can edit. The test checks the regenerated class against the same eight decisions, independent of the compiler's temporary wire names.

For a larger project, [import a source tree](../synthesis/legacy-ip-integration) and inspect its report before deciding which modules to regenerate. To build a circuit with several copies of this selector, use [hierarchical connections](../basics/ports-and-interfaces).
