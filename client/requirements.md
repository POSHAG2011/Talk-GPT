## Packages
react-markdown | For rendering AI responses with formatting
date-fns | For formatting dates in the sidebar
lucide-react | For beautiful icons (already in base, but emphasizing usage)
clsx | For conditional class names (usually with tailwind-merge)
tailwind-merge | For merging tailwind classes

## Notes
Tailwind Config - extend fontFamily:
fontFamily: {
  sans: ["Inter", "sans-serif"],
  mono: ["JetBrains Mono", "monospace"],
}
API expects Replit Auth cookies (credentials: "include").
Chat streaming is not implemented in the current schema (simple request/response), so we will use standard mutations.
