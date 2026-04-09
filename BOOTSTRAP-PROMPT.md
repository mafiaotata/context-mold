# Claude Code Bootstrap Prompt for ContextMold

Copy-paste this prompt to Claude Code when ready to start working on the project.

---

## Prompt

Read CLAUDE.md first. This is the ContextMold project — a CLI tool that generates project-aware context systems for AI coding agents.

Your first task is to bootstrap the project structure. Do the following in order:

1. **Initialize the Node.js project**
   - `npm init` with name `context-mold`, MIT license
   - Add TypeScript, tsup, vitest as devDependencies
   - Add commander as dependency (CLI framework)
   - Configure `tsconfig.json` with strict mode, ES2022 target, NodeNext module
   - Configure `tsup.config.ts` to build `src/cli.ts` as entry point
   - Add `bin` field in package.json pointing to `dist/cli.js`
   - Add scripts: `build`, `dev`, `test`, `lint`

2. **Create the directory structure**
   ```
   src/
   ├── cli.ts
   ├── commands/
   │   └── init.ts
   ├── generators/
   │   └── (empty — will add later)
   ├── scanner/
   │   └── (empty — will add later)
   └── templates/
       └── (empty — will add later)
   tests/
   ```

3. **Implement `src/cli.ts`**
   - Use Commander.js
   - Register 5 commands: init, doctor, drift, session, status
   - Only `init` has implementation — others show "Coming soon" message
   - Add `--version` flag reading from package.json

4. **Implement `src/commands/init.ts`** (wizard skeleton only)
   - Use Commander's built-in prompting or inquirer
   - Ask these 6 questions:
     1. Project name (auto-detect from package.json or directory name)
     2. Stack (auto-detect from package.json dependencies, confirm with user)
     3. Domain type (Financial / Medical / Legal / E-commerce / General)
     4. Team size (Solo / 2-5 / 6+)
     5. AI tools (Claude Code / Cursor / Codex / Mixed)
     6. Custom compliance rules? (y/n)
   - After answers, log the config object to console (actual generation comes next)
   - Save answers to `.contextmold.json` for future reference

5. **Add `.gitignore`**
   - node_modules, dist, .contextmold.json (user-specific), coverage

6. **Write one test**
   - Test that CLI shows version number correctly
   - Test that `init` command exists and is callable

7. **Verify**
   - Run `npm run build` — must succeed
   - Run `npm test` — must pass
   - Run `node dist/cli.js --version` — must show version
   - Run `node dist/cli.js init --help` — must show description

Do NOT implement generators or templates yet — that is the next task. Focus only on the skeleton that compiles, runs, and passes tests.

---

## After bootstrap is done

The next prompt will be: implement generators that produce the 7 docs/ files from the wizard answers. That will be a separate task.
