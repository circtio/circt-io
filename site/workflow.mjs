// These four snippets form one executable example, in reading order.
export const workflow = {
  design: `require 'circt/dsl'

class HalfAdder < CIRCT::Component
  input :a
  input :b
  output :sum
  output :carry

  behavior do
    sum   <= a ^ b
    carry <= a & b
  end
end`,
  test: `require 'circt/test'

rows = [0, 1].repeated_permutation(2)
vectors = rows.map do |a, b|
  total = a + b
  {
    inputs: { a: a, b: b },
    outputs: { sum: total % 2, carry: total / 2 }
  }
end

CIRCT::Test.check(HalfAdder.new('bit'), vectors)`,
  inspect: `adder = HalfAdder.new('bit')
adder.set_input(:a, 1)
adder.set_input(:b, 1)
adder.propagate

sum   = adder.get_output(:sum)
carry = adder.get_output(:carry)

p [carry, sum]  # [1, 0]`,
  export: `# Install the compiler before this step:
# https://circt.io/docs/installation/dev-environment
require 'circt/core'

design = CIRCT.compile(
  HalfAdder,
  frontend: :ruby,
  top: 'HalfAdder'
)

rtl = CIRCT::Codegen.verilog(design)
File.write('HalfAdder.v', rtl)`
};

export const halfAdder = Object.values(workflow).join('\n\n') + '\n';
