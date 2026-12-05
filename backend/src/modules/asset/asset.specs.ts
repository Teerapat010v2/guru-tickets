// สเปคเครื่องจากตัวเก็บสเปค / QR: ข้อมูลมาจากเครื่องลูกค้า ไม่น่าเชื่อถือ — รับเฉพาะฟิลด์ที่กำหนดและจำกัดความยาว/ช่วงตัวเลข
const str = (v, n = 160) => String(v ?? '').slice(0, n);
const num = (v, max) => Math.min(Math.max(Number(v) || 0, 0), max);

export function cleanSpecs(s: Record<string, any>) {
  return {
    model: str(s.model, 120), cpu: str(s.cpu), os: str(s.os, 120), osBuild: str(s.osBuild, 40), bios: str(s.bios, 60), hostname: str(s.hostname, 60), gpu: str(s.gpu),
    ram: str(s.ram, 200), mac: str(s.mac, 40), ip: str(s.ip, 40), lastBoot: str(s.lastBoot, 30), diskType: str(s.diskType, 20),
    ramGB: num(s.ramGB, 4096), diskGB: num(s.diskGB, 1000000), diskFreeGB: s.diskFreeGB == null ? null : num(s.diskFreeGB, 1000000),
    // ไดรฟ์ทั้งหมด: ขนาด / พื้นที่ว่าง (GB)
    drives: (Array.isArray(s.drives) ? s.drives : []).slice(0, 8).map(d => ({ d: str(d?.d, 10), sizeGB: num(d?.sizeGB, 1000000), freeGB: num(d?.freeGB, 1000000) })), year: Number(s.year) || null,
    // จากโปรแกรม QR บันทึกสเปค: Serial เครื่อง + คะแนนสุขภาพ 0–100 (ไม่ส่ง = null)
    serial: str(s.serial, 60), user: str(s.user, 100), license: str(s.license, 200), licenseEnd: str(s.licenseEnd, 10), office: str(s.office, 200), score: s.score == null ? null : Math.round(num(s.score, 100)), verdict: str(s.verdict, 40),
    disks: (Array.isArray(s.disks) ? s.disks : []).slice(0, 8).map(d => ({ name: str(d?.name, 80), type: str(d?.type, 20), sizeGB: num(d?.sizeGB, 1000000) })),
  };
}
