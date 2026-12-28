import { useState } from "react";
import { Dragon } from "./Dragon";
import { heroes, icon } from "./heroes";
import { Modal } from "./Modal";
import { EXTRA, HP, POWER, ages } from "./rules";

const Icon = ({ of }: { of: number }) => <img className="kind" src={icon(of)} alt={heroes[of].element} />;
const three = (n: number[]) => n.join("/");

export function Guide({ close }: { close: () => void }) {
  const [page, turn] = useState(0);
  const pages = [
    <>
      <div className="art">
        <Dragon element={0} age={3} />
        <Dragon element={1} age={2} />
        <Dragon element={4} age={1} />
      </div>
      <h3>เลือกมังกร จัดแถว แล้วส่งไปสู้</h3>
      <p>
        ผลัดกันหยิบมังกรเข้าทีม คนดาวน้อยสุดได้หยิบก่อน เล่น <b>8 รอบ</b> ใครดาวมากสุดชนะ ถ้าดาวเท่ากัน ดูว่าใครล้มมังกรได้มากกว่า
      </p>
      <p>ชนะรอบ 1–3 ได้ ⭐1 · รอบ 4–7 ได้ ⭐2 · รอบ 8 ได้ ⭐3 · เสมอได้ฝั่งละ ⭐1</p>
    </>,
    <>
      <div className="art">
        <Dragon element={5} age={1} />
        <b className="sign">+</b>
        <Dragon element={5} age={1} />
        <b className="sign">=</b>
        <Dragon element={5} age={2} />
      </div>
      <h3>ธาตุและวัยเดียวกัน 2 ตัว รวมร่าง</h3>
      <table>
        <thead>
          <tr>
            <th>วัย</th>
            <th>❤️ เลือด</th>
            <th>💥 พลังพ่น</th>
          </tr>
        </thead>
        <tbody>
          {HP.map((hp, i) => (
            <tr key={hp}>
              <td>{ages[i + 1]}</td>
              <td>{hp}</td>
              <td>{POWER[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>ลงสนาม 3 ตัว สำรองได้ 1 ตัว เกินกว่านั้นต้องปล่อย</p>
    </>,
    <>
      <div className="ring">
        <Icon of={0} /> ▸ <Icon of={3} /> ▸ <Icon of={2} /> ▸ <Icon of={1} /> ▸ <Icon of={0} />
      </div>
      <h3>ธาตุที่ชนะทาง พ่นแรงขึ้นครึ่งหนึ่ง</h3>
      <p>ไฟชนะลม ลมชนะดิน ดินชนะน้ำ น้ำชนะไฟ</p>
      <div className="ring">
        <Icon of={4} /> ◂▸ <Icon of={5} />
      </div>
      <p>แสงกับมืดพ่นใส่กันแรงขึ้นทั้งคู่</p>
      <p>ตัวหน้าสุดพ่นใส่กันพร้อมกัน ใครล้ม ตัวถัดไปขึ้นแทน ทีมที่เหลือรอดชนะ</p>
    </>,
    <>
      <h3>พลังประจำธาตุ (เด็ก/วัยรุ่น/เต็มวัย)</h3>
      <ul className="powers">
        {["พ่นครั้งแรกแรงขึ้น", "คู่ต่อสู้ตัวแรกพ่นใส่เบาลง", "โดนพ่นครั้งแรก เสียเลือดไม่เกิน", "ครั้งแรกได้พ่นก่อน และแรงขึ้น", "ตอนล้ม ให้เลือดตัวถัดไป", "ทุกครั้งที่พ่น ได้เลือดคืน"].map((t, i) => (
          <li key={t}>
            <Icon of={i} />
            <span>
              {t} <b>{three(EXTRA[i])}</b>
            </span>
          </li>
        ))}
      </ul>
      <p>แตะมังกรตัวไหนก็ได้ตอนเลือก เพื่ออ่านพลังของมัน</p>
    </>,
  ];
  const last = page === pages.length - 1;
  return (
    <Modal title="วิธีเล่น" close={close}>
      <div className="guide" key={page}>
        {pages[page]}
      </div>
      <div className="row">
        <button disabled={!page} onClick={() => turn(page - 1)}>
          ก่อนหน้า
        </button>
        <span>
          {page + 1} / {pages.length}
        </span>
        <button className="go" onClick={() => (last ? close() : turn(page + 1))}>
          {last ? "เข้าใจแล้ว" : "ถัดไป"}
        </button>
      </div>
    </Modal>
  );
}
