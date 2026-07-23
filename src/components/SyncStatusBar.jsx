import { useEffect, useState } from "react";

const STALE_THRESHOLD_MS = 10000;

// แสดงเฉพาะตอนเปิดโหมด sync — บอกว่าข้อมูลจาก Sheet สดแค่ไหน และเตือนเป็น
// สีแดงถ้าเชื่อมต่อไม่ได้/ข้อมูลเก่าเกินไป (ผู้ดำเนินกิจกรรมจะได้รู้ว่าตัวเลข
// ที่เห็นอาจไม่ตรงกับ Sheet จริง ๆ แล้ว)
export default function SyncStatusBar({ lastSyncAt, syncError }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const msSinceSync = lastSyncAt ? now - lastSyncAt : Infinity;
  const secondsAgo = lastSyncAt ? Math.max(0, Math.floor(msSinceSync / 1000)) : null;

  // ยังไม่เคย sync สำเร็จ *และ* ยังไม่มี error = กำลังรอ fetch แรกอยู่ ไม่ใช่
  // "เชื่อมต่อไม่ได้" — ถ้าไม่แยกเคสนี้ออกมา ทุกครั้งที่โหลดหน้าในโหมด sync
  // จะมีแถบแดง "เชื่อมต่อ Sheet ไม่ได้" แวบขึ้นมา ~1 วิ ก่อน fetch แรกเสร็จ
  // ซึ่งบนโปรเจกเตอร์กลางงานจะดูเหมือนระบบพัง
  const isConnecting = !lastSyncAt && !syncError;
  const isStale = !isConnecting && (Boolean(syncError) || msSinceSync > STALE_THRESHOLD_MS);

  if (isConnecting) {
    return (
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50">
        <span className="bg-black/60 text-white font-semibold px-4 py-1.5 rounded-full shadow-lg text-sm tracking-wide backdrop-blur-sm">
          ⏳ กำลังเชื่อมต่อ Sheet…
        </span>
      </div>
    );
  }

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50">
      {isStale ? (
        <span className="bg-red-600 text-white font-bold px-4 py-1.5 rounded-full shadow-lg text-sm tracking-wide">
          ⚠️ ข้อมูลไม่สด — เชื่อมต่อ Sheet ไม่ได้
        </span>
      ) : (
        <span className="bg-black/60 text-white font-semibold px-4 py-1.5 rounded-full shadow-lg text-sm tracking-wide backdrop-blur-sm">
          🔄 ซิงก์ล่าสุด: {secondsAgo} วินาทีที่แล้ว
        </span>
      )}
    </div>
  );
}
