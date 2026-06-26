# โครงสร้างระบบหอพัก (Dormitory Management System)

---

## ภาพรวมระบบ

ระบบจัดการหอพักรองรับการเพิ่มหอพักหลายแห่ง ดูห้องว่าง เชื่อมเครือข่ายหอพัก และรีวิว/ให้ดาวได้

---

## โครงสร้าง Folder (Monorepo)

```
dormitory-system/
├── apps/
│   ├── web/                    ← Next.js 14 (frontend)
│   │   ├── app/
│   │   │   ├── (auth)/         ← login, register
│   │   │   ├── dorms/          ← รายการหอพัก
│   │   │   │   ├── page.tsx    ← หน้าค้นหาหอ
│   │   │   │   └── [id]/       ← หน้ารายละเอียดหอ
│   │   │   ├── dashboard/      ← เจ้าของหอจัดการ
│   │   │   └── network/        ← หน้าเครือข่ายหอ
│   │   ├── components/
│   │   │   ├── DormCard.tsx
│   │   │   ├── RoomGrid.tsx
│   │   │   ├── ReviewForm.tsx
│   │   │   └── StarRating.tsx
│   │   └── lib/
│   │       ├── api.ts
│   │       └── socket.ts
│   │
│   └── api/                    ← Hono (backend API)
│       ├── src/
│       │   ├── index.ts        ← entry point
│       │   ├── routes/
│       │   │   ├── auth.ts
│       │   │   ├── dorms.ts
│       │   │   ├── rooms.ts
│       │   │   ├── reviews.ts
│       │   │   └── network.ts
│       │   ├── middleware/
│       │   │   ├── auth.ts     ← JWT verify
│       │   │   └── rateLimit.ts
│       │   └── services/
│       │       ├── dormService.ts
│       │       ├── roomService.ts
│       │       ├── reviewService.ts
│       │       └── networkService.ts
│
├── packages/
│   ├── db/                     ← Prisma schema + client
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── types/                  ← TypeScript types ที่ใช้ร่วมกัน
│   └── config/                 ← env config ร่วม
│
├── docker-compose.yml
└── package.json
```

---

## Node และ Tech Stack

| Layer | Technology | หน้าที่ |
|---|---|---|
| Frontend | Next.js 14 + TypeScript | UI หลัก, SSR, routing |
| Styling | Tailwind CSS + shadcn/ui | ดีไซน์ component |
| API | Hono.js (Node.js) | REST API, lightweight, edge-ready |
| Auth | JWT + bcrypt | Login, session, role |
| Realtime | Socket.io | สถานะห้องว่าง live |
| ORM | Prisma | query DB แบบ type-safe |
| Main DB | PostgreSQL | ข้อมูลหลัก (หอ, ห้อง, ผู้ใช้) |
| Reviews DB | MongoDB | คอมเม้น, รีวิว (document-based) |
| Cache | Redis | session, ผลค้นหา, rate limit |
| Storage | Supabase Storage / S3 | รูปภาพหอพัก |
| Deploy | Docker + Nginx | containerize ทุก service |
| CI/CD | GitHub Actions | auto deploy |

---

## Database Schema หลัก (PostgreSQL via Prisma)

```prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  password  String
  role      Role     @default(TENANT)
  name      String
  createdAt DateTime @default(now())
  dorms     Dorm[]   @relation("DormOwner")
}

enum Role {
  ADMIN
  OWNER      // เจ้าของหอ
  TENANT     // ผู้เช่า
  GUEST      // ยังไม่ login
}

model Dorm {
  id          String   @id @default(cuid())
  name        String
  description String?
  address     String
  lat         Float?
  lng         Float?
  images      String[]
  ownerId     String
  owner       User     @relation("DormOwner", fields: [ownerId], references: [id])
  rooms       Room[]
  network     DormNetwork[]
  createdAt   DateTime @default(now())
}

model Room {
  id        String     @id @default(cuid())
  dormId    String
  dorm      Dorm       @relation(fields: [dormId], references: [id])
  number    String     // เลขห้อง
  floor     Int
  type      RoomType
  price     Float
  status    RoomStatus @default(AVAILABLE)
  createdAt DateTime   @default(now())
}

enum RoomStatus {
  AVAILABLE   // ว่าง
  OCCUPIED    // มีผู้เช่า
  RESERVED    // จอง
  MAINTENANCE // ซ่อม
}

enum RoomType {
  SINGLE
  DOUBLE
  STUDIO
  DELUXE
}

model DormNetwork {
  id         String @id @default(cuid())
  dormId     String
  dorm       Dorm   @relation(fields: [dormId], references: [id])
  networkId  String // group/chain ID
  joinedAt   DateTime @default(now())
}
```

### MongoDB Collection: Reviews

```json
{
  "_id": "ObjectId",
  "dormId": "cuid-from-postgres",
  "userId": "cuid-from-postgres",
  "userName": "สมชาย ใจดี",
  "rating": 4,
  "comment": "หอสะอาด เจ้าของใจดี",
  "images": ["url1", "url2"],
  "createdAt": "ISODate",
  "helpful": 12
}
```

---

## API Routes

### Auth
```
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
```

### Dorms
```
GET    /api/dorms              ← รายการหอทั้งหมด (filter, search)
POST   /api/dorms              ← เพิ่มหอใหม่ (OWNER+)
GET    /api/dorms/:id          ← รายละเอียดหอ
PUT    /api/dorms/:id          ← แก้ไขหอ (OWNER+)
DELETE /api/dorms/:id          ← ลบหอ (OWNER+)
GET    /api/dorms/:id/rooms    ← ห้องทั้งหมดในหอ
GET    /api/dorms/:id/rooms/available ← ห้องว่าง
```

### Rooms
```
POST   /api/dorms/:id/rooms        ← เพิ่มห้อง
PUT    /api/rooms/:roomId          ← แก้ไขห้อง/สถานะ
DELETE /api/rooms/:roomId          ← ลบห้อง
PATCH  /api/rooms/:roomId/status   ← เปลี่ยนสถานะห้อง
```

### Reviews
```
GET    /api/dorms/:id/reviews      ← รีวิวของหอ
POST   /api/dorms/:id/reviews      ← เขียนรีวิว (TENANT+)
PUT    /api/reviews/:reviewId      ← แก้รีวิวตัวเอง
DELETE /api/reviews/:reviewId      ← ลบรีวิว
```

### Network (เครือข่ายหอ)
```
GET    /api/networks               ← เครือข่ายทั้งหมด
POST   /api/networks               ← สร้างเครือข่ายใหม่
POST   /api/networks/:id/join      ← เข้าร่วมเครือข่าย
DELETE /api/networks/:id/leave     ← ออกจากเครือข่าย
GET    /api/networks/:id/dorms     ← หอในเครือข่ายนี้
```

---

## Socket.io Events (Realtime)

```
Client → Server:
  join:dorm        { dormId }       ← subscribe ดูสถานะห้องของหอนี้

Server → Client:
  room:status      { roomId, status }  ← เมื่อสถานะห้องเปลี่ยน
  dorm:new-review  { dormId, review }  ← มีรีวิวใหม่
```

---

## User Roles และ Permission

| Action | Guest | Tenant | Owner | Admin |
|---|:---:|:---:|:---:|:---:|
| ดูรายการหอ | ✅ | ✅ | ✅ | ✅ |
| ดูห้องว่าง | ✅ | ✅ | ✅ | ✅ |
| เขียนรีวิว | ❌ | ✅ | ✅ | ✅ |
| เพิ่มหอ | ❌ | ❌ | ✅ | ✅ |
| จัดการห้อง | ❌ | ❌ | ✅ | ✅ |
| สร้างเครือข่าย | ❌ | ❌ | ✅ | ✅ |
| ลบหอใคร | ❌ | ❌ | ❌ | ✅ |

---

## การ Deploy (Docker Compose)

```yaml
services:
  web:       # Next.js
  api:       # Hono API
  postgres:  # PostgreSQL
  mongo:     # MongoDB
  redis:     # Redis
  nginx:     # Reverse proxy
```

---

## ขั้นตอนเริ่มต้นพัฒนา

1. `pnpm create turbo` → สร้าง monorepo
2. เพิ่ม `apps/web` (Next.js) และ `apps/api` (Hono)
3. สร้าง `packages/db` → `npx prisma init`
4. เขียน schema แล้ว `npx prisma migrate dev`
5. ตั้ง Docker Compose สำหรับ local dev
6. เริ่ม feature แรก: Auth → Dorm CRUD → Room Status → Reviews
