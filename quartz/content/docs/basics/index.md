---
title: "Ruby hardware DSL"
tags:
  - basics
  - ruby
---

Ruby evaluates the component definition during elaboration. The resulting logic evaluates whenever its inputs change. A testbench supplies input vectors and checks the outputs after each evaluation or clock edge.

| Task | API | Example |
| --- | --- | --- |
| Generate a circuit | [Ruby DSL](./ruby-dsl-fundamentals) | Set the number of datapath lanes |
| Compute a signal | [Signal expressions](./signals-and-types) | Derive an adder's carry bit |
| Connect components | [Ports and interfaces](./ports-and-interfaces) | Map a child output to a bus |
| Check a result | [Test vectors and RSpec](./testing-with-rspec) | Assert a pin value after a clock edge |

Run the examples from the [Ruby workspace](../installation/getting-started). The [component library](../components/) provides gates, registers, memory and controllers.
