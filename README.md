# Virtual Talk

**Tagline:** Beyond Chat. Into a World.

Virtual Talk is a modern, cozy, invite-only 3D social communication platform built with **Django**, **Django Channels (WebSockets)**, **Three.js**, and **SQLite** (with PostgreSQL-ready configuration).

---

## Key Features
- **Invite-Only Accounts**: Signup requires a valid invite code; every new user receives 3 invite codes and their own personal 3D room.
- **Friend System & Privacy**: Send/accept/reject friend requests, remove friends, block, and report users. Accepted friends can directly enter each other's 3D rooms without repeated approval; removing a friend immediately revokes room access.
- **Personal 3D Rooms & Avatars (Three.js)**: Cozy, sunlit 3D interiors with customizable themes, furniture/decor, mood-based atmosphere, click/WASD avatar movement, Walk-to-Chat bubbles, and Silent Hangout mode.
- **Real-Time & Persistent Messaging**: One-to-one WebSocket chat with persistent history, emoji reactions, typing indicators, read receipts, unread badges, and offline Room Messaging Area notes.
- **Social Experiences**: Shared live drawing board, group quizzes, friendship memories gallery, secret rooms with passcodes, birthday celebrations, and a real-time notification center.

---

## Installation & Setup

1. **Navigate to the project directory**
   ```bash
   cd virtual-talk
   ```

2. **Create and activate a virtual environment**
   - Windows (PowerShell):
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\Activate.ps1
     ```
   - macOS / Linux:
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment (optional)**
   Copy `.env.example` to `.env` if you want custom `SECRET_KEY` or PostgreSQL credentials (`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`). By default, SQLite (`db.sqlite3`) is used automatically.

5. **Run database migrations**
   ```bash
   python manage.py makemigrations accounts friends messaging rooms notifications
   python manage.py migrate
   ```

6. **Seed demo data (invite codes & sample friends)**
   ```bash
   python manage.py seed_demo
   ```
   - Demo Invite Codes: `VT-WELCOME-2026`, `VT-COZY-ROOM`, `VT-FRIENDS-01`
   - Demo Accounts (password `VirtualTalk123!`): `aria`, `liam`, `maya`

7. **Run the ASGI server (Daphne / Django Channels)**
   ```bash
   python manage.py runserver
   ```
   *(Daphne is configured in `INSTALLED_APPS` and `ASGI_APPLICATION`, so `runserver` serves both HTTP and WebSockets automatically.)*

8. **Run the test suite**
   ```bash
   python manage.py test
   ```
