# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Global clients looking for technical services, and Haider managing requests, delivery, and the client relationship.

## Product Purpose

The site helps clients discover and request web development, automation, AI, and security services, then follow their orders and project delivery.

## Positioning

Services are built and delivered personally by a developer with both product-building and cybersecurity experience.

## Operating Context

Clients browse the public site, discuss scope, request work, and use the client portal. Haider reviews requests and manages client work through the hidden admin area.

## Capabilities and Constraints

- The site uses TanStack Start, Supabase Auth and Postgres, and Cloudflare deployment.
- AI assistance uses Gemini through server-side functions.
- Service prices are indicative until a scope is agreed; prices and payments are not decided by AI.
- No payment is considered confirmed from a browser redirect.
- The client portal route is `/app`.
- Current order and payment setup uses guest requests and manual Payoneer payment links.

## Brand Commitments

- The product is haidermohsin.com, operated by Haider Mohsin.
- The site voice is direct, personal, and clear about scope and pricing.

## Evidence on Hand

- Service catalog and package prices: `src/lib/seed.ts`.
- Existing website interface and design tokens: `src/styles.css` and `src/components/site/`.
- No client testimonials or quantified outcome claims are confirmed in the repository.

## Product Principles

- Make service selection and requesting work straightforward.
- Keep order and payment state explicit and verifiable.
- Treat user text as untrusted input.
- Keep private client data restricted to its owner and administrators.
