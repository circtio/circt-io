require 'circt/dsl'

class HalfAdder < CIRCT::Component
  input :a
  input :b
  output :sum
  output :carry

  behavior do
    sum   <= a | b
    carry <= a & b
  end
end
