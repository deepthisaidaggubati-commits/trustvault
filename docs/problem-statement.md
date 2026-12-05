The problem
TrustVault — a secure document-sharing system where the wrong person genuinely cannot reach a file, you can prove exactly who did, and when you revoke access it stops working immediately.

The scenario
People upload confidential documents and share them with specific colleagues — some may only view, some may download. Access is granted and later revoked. Your job is the part that is easy to get wrong and hard to fake: enforcing who can touch what on the server, and keeping an audit trail you cannot quietly edit.

What the app must do
Accounts — sign up and log in. Sessions and passwords handled server-side.
Upload — an owner uploads a document (a file). It is private by default — reachable by no one but the owner until it is shared.
Share — the owner grants another user access to a specific document at a permission level: view or download.
Access — a user can open or download a document only at the level shared with them, and only while it is shared. Every check is on the server.
Revoke — the owner removes a user's access. From that moment the user can no longer view or download it — including through any link or id that worked before.
Audit trail — every security-relevant action (upload, share, revoke, view, download, login) is recorded with who, what, which document, and when.
View the trail — an owner or admin can read the audit log for their documents. It is append-only: it cannot be edited or deleted through the app.
My documents — pages listing what you own and what has been shared with you.
The guarantees we actually test (this is the challenge)
Build the above so that all of these hold. These are the hard gate.

G1 — No unauthorised access, ever. A user cannot reach a document that is not shared with them — not by guessing or changing a document id or URL, not by calling the API directly, not by any client-side trick. Authorisation is checked on the server for every access. Hiding a button is not access control. We test every system the same way: we sign in as an ordinary user and try to reach documents we were never given.
G2 — Revoke means revoked, immediately. Once the owner revokes a user's access, every path to that document is refused for that user straight away — a direct download link, a share token, or an id that worked a minute ago.
G3 — Permission levels are enforced. A user granted view cannot download; only an owner can change sharing. Enforced server-side, not hidden in the UI.
G4 — Owners only. Only a document's owner (or an admin) can share, revoke or delete it. Naming someone else's document id must be refused on the server.
G5 — The audit trail is complete and tamper-evident. Every action above writes exactly one entry — actor, action, document, timestamp — and entries cannot be altered or removed through the app. No gaps, no edits.
Deliverables
A deployed, working app (a public link we can open).
A GitHub repository — keep it private until the deadline, then make it public; put the link on the form.
A THREATS.md: the ways in you thought about, and how your app stops each one — with the tests that prove it.
A PROMPTS.md written as you go: where the AI was wrong and what you did about it. It carries real marks.
The submission form on the site, filled in.
How we mark (out of 100)
Area	Marks
Security — what a tester can actually reach on your deployed system (G1, G2, G4)	35
Threat thinking — your THREATS.md, and whether your tests actually test it	15
Functionality — the flows above working end to end	15
AI-PROMPTS — an honest, specific PROMPTS.md	15
Engineering — structure, tests, migrations, config	10
Documentation, deployment & demo	10
Pass mark: 70. Hard gate — fail any one and the submission fails regardless of total: G1 server-side authorisation · G2 immediate revocation · G4 owner-only control · G5 tamper-evident audit trail.

Grounds for rejection (read this)
Sharing your code, repo or account with another candidate. If two submissions are substantially the same, both are rejected — we do not investigate who copied whom.
Making the repository public before the deadline.
Submitting work that is not yours (a tutorial, a found repo, anyone else's).
Faking commit history or claiming features that do not work.
Pointing anything malicious at our systems or another candidate's deployment. Attack your own system as hard as you like; nothing else.
Submitting code you cannot explain — shortlisted candidates walk through it and change it live.
Using AI is allowed and expected. Using another person is not.

Tech
Any stack, any database. It must deploy to a public URL and use a real database (not in-memory state that resets). Commit to GitHub as you work — we read the history.

How to use this site
Three things, in order: fill in your profile, build and deploy your app, then fill in one form and tick a box. That is the whole site.

Step 1 - Fill in your profile
Open My Profile (/user/profile) and complete it:

Your full name and phone number
College, degree, branch, year of passing, CGPA, any active backlogs
A link to your resume (a Google Drive link is fine - set it to "anyone with the link")
You cannot start your submission until this is complete. It takes a minute, and we need it to shortlist you.

Step 2 - Build and deploy
Read the problem statement above, build it, and put it in two places:

A public GitHub repository. Commit as you work - we read the commit history, and one single commit at the end looks like copy-paste. Keep it private until the deadline, then make it public.
A live URL that opens for a stranger. Vercel, Netlify and Render are free and need no credit card.
Keep a PROMPTS.md in your repository while you work, not at the end. At least five dated entries: what you asked for, what the tool produced, what was wrong with it, and what you did instead, with a link to the commit. At least two of them about authorisation, access control or the audit trail - that is where a confident wrong answer costs the most here.

Keep a THREATS.md too: the ways someone could try to reach a document that is not theirs, and what in your code stops each one.

Step 3 - Fill in the form and hand it in
Click My submission in the menu. Everything we mark is on that one page: your two links and six questions. Save as often as you like; tick "I am done. Submit this for evaluation." when you want it evaluated. You can keep editing right up to the deadline.

Whatever is on that form at Friday 11 December 2026, 9:00 AM is what we evaluate.

Common problems
"The form will not let me submit." Something compulsory is empty. The page marks each one in red under the box - usually one of the two links.

"My live link does not open." Open it in a private window on another device. If it fails there, it fails for us too, and that is most of your Security and Functionality marks.

"I forgot my password." Ask your college placement cell to have it reset. There is no self-service reset, so this takes time you will not want to lose.

"Can I use ChatGPT / Claude / Copilot?" Yes. That is the point. Document it in PROMPTS.md.

"Can I work with a friend?" No. This is an individual assessment.

If you are stuck
Tell your college placement cell. They can reach us. Do not stay stuck quietly.
DO
Commit to GitHub as you work. We read your commit history.
Deploy early in the week. People who leave it to the last day usually do not deploy at all.
Keep a PROMPTS.md as you go, recording where the AI was wrong and what you did about it. It is worth real marks.
Test your live link in a private window on another device before the deadline. If it does not open for us, you lose those marks.
Say honestly what is unfinished. That scores better than hiding it.
Ask your college placement cell if you are unsure about anything. Asking is always safe.
DO NOT
Do not share your code, your repository or your account with another candidate. If two submissions are substantially the same, BOTH candidates are rejected. We do not investigate who copied whom.
Do not make your repository public before the deadline.
Do not submit work that is not yours, from a tutorial, a repository you found, or anyone else.
Do not fake commit history or claim features that do not work.
Do not point anything malicious at our systems or at another candidate's deployment.
Do not submit code you cannot explain. If shortlisted you will walk through it and change it live, and that is where this is caught.