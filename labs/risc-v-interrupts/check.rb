plic = RV::Plic.new
pulse(plic, rst: 1)
def store(controller, address, word)
  pulse(controller, rst: 0, addr: address, mem_read: 0, mem_write: 1,
        write_data: word, funct3: RV::Funct3::WORD, source1: 0, source10: 0)
end
def claim(controller)
  pulse(controller, addr: RV::Plic::CLAIM_COMPLETE_ADDR,
        source1: 0, source10: 0, mem_read: 1, mem_write: 0)
  controller.get_output(:read_data)
end
store(plic, RV::Plic::PRIORITY_1_ADDR, 1)
store(plic, RV::Plic::PRIORITY_10_ADDR, 2)
store(plic, RV::Plic::ENABLE_ADDR, (1 << 1) | (1 << 10))
store(plic, RV::Plic::THRESHOLD_ADDR, 2)
pulse(plic, mem_write: 0, source1: 1, source10: 1)
raise 'threshold admits equality' unless plic.get_output(:irq_external).zero?
store(plic, RV::Plic::THRESHOLD_ADDR, 0)
raise 'pending request lost' unless plic.get_output(:irq_external) == 1
first = claim(plic)
raise 'priority inverted' unless first == 10
raise 'second grant in service' unless claim(plic).zero?
complete = first
store(plic, RV::Plic::CLAIM_COMPLETE_ADDR, complete)
second = claim(plic)
raise "source 1 still blocked, expected claim=1, got #{second}" unless second == 1
store(plic, RV::Plic::CLAIM_COMPLETE_ADDR, 1)
raise 'spurious request' unless claim(plic).zero?
puts 'PASS  threshold deferred both, source 10 completed before source 1'
