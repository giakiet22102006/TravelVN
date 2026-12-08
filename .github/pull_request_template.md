## Summary

<!-- Briefly describe what this PR changes and why. Link related issue(s). -->
- Closes #

## Type of Change

- [ ] Bug fix (non-breaking change fixing an issue)
- [ ] New feature (non-breaking change adding functionality)
- [ ] Security hardening / dependency update
- [ ] Refactor / clean-code / performance optimization
- [ ] Documentation / CI / DevOps

## Security & Architecture Checklist

- [ ] No secrets, tokens, or PII committed to code or logs
- [ ] All new/modified `/api/admin/**` routes enforce `getCurrentAdmin` / `requireAdmin` + RBAC permission checks
- [ ] All new/modified `/api/client/account/**` and `/api/client/wishlist/**` routes enforce `getCurrentUser`
- [ ] Public auth/mutation routes apply `checkRateLimitAsync`
- [ ] Database schema changes include a Prisma migration and backwards-compatible rollout plan (if applicable)

## Verification Evidence

<!-- Paste actual command outputs or screenshots — never claim tests pass without running them. -->
- [ ] `npx tsc --noEmit` passes
- [ ] `npm run lint:ci` passes
- [ ] `npm run test:coverage` passes (coverage thresholds met)
- [ ] `npm run build` passes
- [ ] E2E / manual smoke tested (describe below)

## Blast Radius & Rollback Plan

- **Affected areas:** <!-- e.g. checkout pricing, admin orders, CI workflow -->
- **Rollback steps:** <!-- e.g. revert PR commit; no destructive DB migration -->
