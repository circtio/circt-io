---
title: "Ruby hardware basics"
tags:
  - basics
  - ruby
---

A Ruby testbench calls methods one at a time. A circuit describes wires that are all connected at once. The quickest way to tell those worlds apart is to ask when a value becomes known.

| If you know it… | Use | Example |
| --- | --- | --- |
| While writing or generating the class | [Ruby and the DSL](./ruby-dsl-fundamentals) | Number of lanes in a datapath |
| When inputs settle | [Signal expressions](./signals-and-types) | A carry or a branch decision |
| When connecting blocks | [Ports and interfaces](./ports-and-interfaces) | Which component drives a bus |
| After applying a test vector | [Checks and RSpec](./testing-with-rspec) | An expected output or failure message |

Start with the [Ruby workspace](../installation/getting-started). Each example runs as a regular Ruby file. When you need a register, RAM or controller, see [Components](../components/).
