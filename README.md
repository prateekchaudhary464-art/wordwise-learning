# WordWise Learning

Set up the database with these 4 exact tables:

1. vocabulary (id, language, word, meaning, example)

2. sessions (id, user_id, language, started_at)

3. attempts (id, session_id, vocabulary_id, answer, correct)

4. preferences (user_id, daily_goal)

Permissions:

- Make "vocabulary" read-only so students can view words but cannot add, edit, or delete them.

- Allow students to save and view records in sessions, attempts, and preferences.

Starter data:

- Add 8 beginner Hindi words, 6 English words, 6 Spanish words, and 6 French words with simple meanings and example sentences.

- Set default daily_goal = 5 for user "student_1".

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/7df418b8-9f7d-465a-a7f6-018bdcd452b5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
