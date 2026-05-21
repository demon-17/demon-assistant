# demon assistant

A working local website for managing a legit Free Fire guild.

## Run

```powershell
npm start
```

Then open:

```text
http://127.0.0.1:4173/demon-assistant
```

## Features

- Guild UID, post, and region profile
- Roster cards with rank, role, activity, K/D, fair-play status, and power score
- Task and event planner
- Recruitment post generator
- Fair-play pledge and rules
- Browser local saving
- JSON import and export for backups

## Upload To Google Firebase Hosting

Install and login:

```powershell
npm install -g firebase-tools
firebase login
```

Create or choose a Firebase project:

```powershell
firebase init hosting
```

When Firebase asks:

- Public directory: `.`
- Configure as single-page app: `Yes`
- Overwrite `index.html`: `No`

Deploy:

```powershell
firebase deploy
```

After deploy, Firebase gives you a public website URL.
