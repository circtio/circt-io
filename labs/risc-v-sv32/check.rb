tlb = RV::Sv32Tlb.new
pulse(tlb, rst: 1)
va = 0x1005
root = 1
tables = page_tables(true)
l1_addr = (root << 12) + (va >> 22) * 4
l0_addr = ((tables.fetch(l1_addr) >> 10) << 12) + ((va >> 12) & 1023) * 4
def fill(tlb, va, root, pte)
  pulse(tlb, rst: 0, flush: 0, fill_en: 1,
        fill_root_ppn: root, fill_vpn: va >> 12, fill_ppn: pte >> 10,
        fill_perm_r: pte[1], fill_perm_w: pte[2])
  drive(tlb, fill_en: 0, lookup_en: 1, lookup_vpn: va >> 12, lookup_root_ppn: root)
end

fill(tlb, va, root, tables.fetch(l0_addr))
raise 'missing translation' unless tlb.get_output(:hit) == 1
pa = (tlb.get_output(:ppn) << 12) | (va & 0xfff)
raise 'wrong status address' unless pa == UART + 5
drive(tlb, lookup_root_ppn: 2)
raise 'different root hit' unless tlb.get_output(:hit).zero?

# Changing memory alone cannot revoke a cached permission.
tables[l0_addr] = page_tables(false).fetch(l0_addr)
drive(tlb, lookup_root_ppn: root)
raise 'lost cached write bit' unless tlb.get_output(:perm_w) == 1
invalidate = 1
pulse(tlb, flush: invalidate)
hit = tlb.get_output(:hit)
raise "stale translation, expected hit=0, got #{hit}" unless hit.zero?
fill(tlb, va, root, tables.fetch(l0_addr))
raise 'lost read grant' unless tlb.get_output(:hit) == 1 && tlb.get_output(:perm_r) == 1
raise 'write grant survived' unless tlb.get_output(:perm_w).zero?
puts 'PASS  translated status 0x%08x, invalidated and refilled read-only' % pa
