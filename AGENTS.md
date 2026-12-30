<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Application architecture
- Use the root route for the shared marketplace header and footer so all content pages keep consistent navigation.
- Keep demonstration lot data and pure filtering in `src/lib/marketplace.ts`; lots stay fictional and labeled as such.
- Store proposals, listings and unanswered questions as rows in the team's Google Sheet via `src/lib/sheets.server.ts` (gateway, RAW input), called only from server functions; no database yet, so the sheet is the team inbox.
- Validate contact forms with the shared schema in `src/lib/contact.ts` on both browser and server so limits never drift.
- Use dedicated catalog, lot-detail, and how-it-works routes, with route-level social metadata for independent navigation and sharing.
- Integrate circular-economy program content into the existing how-it-works page and link it from the home page, rather than replacing the marketplace flow or creating a second landing page.
- Keep hub preparation guidance in `docs/protocolo-operacional-hubs.md` and summarize it on the how-it-works page; guidance must not imply that demonstration lots are inspected or certified.
- Roles live only in `public.user_roles` (checked via `has_role`/`manages_hub` security-definer functions); never on profiles, to prevent privilege escalation.
- `has_role` must return false without a session and restrict lookups to self or administrators using a nonrecursive caller check; keep anonymous execution for public RLS policies and preserve role-privacy regression tests.
- Weights use numeric(12,3) and money numeric(12,2); never floats, so financial math stays exact.
- Material prices live only in `material_prices` with source, date, price type and verification; never invent prices — no verifiable source means "cotação pendente". Retired materials are deactivated, never deleted, to keep history.
- Owner-approved planning estimates may be stored with `nao_verificado` and their actual provenance; always show their unverified status and never present them as verified regional averages or hub offers.
- Public price reads must require a current validity period, active material and active hub; administrators retain all history and managers retain history only for active assigned hubs. Preserve the database-role regression checks when changing these policies.
- Administrator roles are assigned only through protected administrative operations; never grant roles from email addresses or unverified authentication metadata.
- AI Gateway calls such as `askAssistant` must use `requireSupabaseAuth`; public FAQ content remains separate from the paid assistant.
- Only administrators can mark material prices verified, use confirmed quotation types, or change hub status; managers may save unverified/expired nonconfirmed prices and edit active hub details. Confirmed quotations require verified status, and the display must also check validity.
- `lot-photos` has no anonymous storage SELECT policy: public lot images are served through `/api/lot-photos/...` after a fresh published-lot RLS read, never through client-facing signed URLs; administrator browser reads are owner-bound, and the publication trigger only validates photo existence.
- Public marketplace lot reads expose only the columns used by public pages; internal review flags and staff account IDs require the verified-admin server path, never table-wide anonymous or authenticated SELECT.
- Personal profile reads are limited to the profile owner and administrators; hub-management roles must never grant SELECT on other members' profiles or their personal details.
