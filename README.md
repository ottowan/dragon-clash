# Dragon Clash

ศึกมังกรหกธาตุ: แย่งกันเลือกมังกรเข้าทีม จัดแถว แล้วส่งไปสู้กัน เล่นได้ 2–6 คน ครบ 8 รอบใครดาวมากสุดชนะ กติกาเต็มอยู่ใน [docs/GAME_RULES.md](docs/GAME_RULES.md)

## เปิดเล่น

```
docker compose up -d --build
```

เข้าที่ http://localhost:8092 (เปลี่ยนพอร์ตด้วย `WEB_PORT`)

## ทดสอบ

```
cd backend && go test ./...
cd backend && go run ./cmd/sim 1500      # บอทเล่นกันเอง ดูสมดุล
cd frontend && npm test
cd frontend && npx playwright test       # ต้องเปิดเกมไว้ก่อน
```

ตัวเลขสมดุลอยู่ที่ `Default()` ใน `backend/internal/game/rules.go` แก้แล้วต้องแก้ `frontend/src/rules.ts` และ `docs/GAME_RULES.md` ด้วย (`npm test` จะเตือนถ้าหน้าจอไม่ตรง)

ภาพมังกรย่อมาจาก Dragon Sweeper ด้วย `art/shrink.py`
