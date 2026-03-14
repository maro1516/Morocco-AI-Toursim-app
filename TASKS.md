# Project Tasks

## Infrastructure & Tooling
- [ ] **Document all PRs using Context7**: Implement a task/utility to automatically generate Pull Request documentation. This utility should analyze changes via `git diff` and use Context7 to fetch up-to-date documentation for affected libraries, then use Gemini AI to synthesize a comprehensive PR description.

## AI Optimization
- [ ] Migrate AI endpoints to Firebase Functions for better scalability and security.
- [ ] Secure `GEMINI_API_KEY` via Firebase Secret Manager.

## UI/UX
- [ ] Optimize production bundle (~2MB) via React.lazy and Suspense for heavy components like Admin Dashboard.
