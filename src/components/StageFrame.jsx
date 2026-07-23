import { useEffect, useState } from "react";

// ล็อกทั้งแอปไว้ในเวที (stage) ขนาดคงที่ 1920×1080 แล้ว "ยืด" ทั้งก้อนด้วย CSS
// transform ให้เต็ม viewport จริงพอดีทุกด้าน — เนื้อหาข้างในยังคิดบนพิกัด
// 1920×1080 คงที่ (SquadView/CountrySelect ไม่ต้องรู้เรื่อง viewport จริง)
//
// ประวัติ: เดิม bg-main.png ใช้ `bg-cover` → บนจอ 16:10 (โน้ตบุ๊ก ASUS 1920×1200)
// ครอปซ้าย-ขวาจนโลโก้ KMUTT มุมซ้ายบนหาย · รอบถัดมาใช้ scale แบบรักษาสัดส่วน
// (min) แล้วเติม letterbox → แก้การครอปได้แต่เหลือแถบขอบจอ
//
// รอบ 2026-07-22 (user เลือก "ยืดเต็มขอบจอทุกด้าน"): เปลี่ยนเป็น **สเกลแยกแกน**
// scaleX = vw/1920, scaleY = vh/1080 → เวทีเต็ม viewport พอดีทุกด้าน ไม่มี
// letterbox เลย · ทุกอย่าง (รวมโลโก้ที่ฝังใน bg-main.png ด้วย background-size:
// 100% 100%) ยืดไปด้วยกัน จึง **ไม่มีการครอป** ที่สัดส่วนใด · จอ 16:9 ไม่เพี้ยน
// เลย (sx=sy) จอ 16:10 ยืดแนวตั้ง ~11% เล็กน้อย ซึ่งเป็นสิ่งที่ user ยอมรับ
const STAGE_WIDTH = 1920;
const STAGE_HEIGHT = 1080;

function computeScale() {
  return {
    sx: window.innerWidth / STAGE_WIDTH,
    sy: window.innerHeight / STAGE_HEIGHT,
  };
}

export default function StageFrame({ children }) {
  const [scale, setScale] = useState(computeScale);

  useEffect(() => {
    function onResize() {
      setScale(computeScale());
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <div
      className="fixed inset-0 overflow-hidden flex items-center justify-center"
      // สีพื้นสำรอง — ปกติจะมองไม่เห็นเพราะเวทียืดเต็ม viewport พอดีทุกด้านแล้ว
      style={{ backgroundColor: "#4f7f10" }}
    >
      <div
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          transform: `scale(${scale.sx}, ${scale.sy})`,
          transformOrigin: "center",
          backgroundImage: "url(/design/bg-main.png)",
          backgroundSize: "100% 100%",
          position: "relative",
          flexShrink: 0,
        }}
      >
        {children}
      </div>
    </div>
  );
}
