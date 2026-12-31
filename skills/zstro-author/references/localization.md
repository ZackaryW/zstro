# Localization

Inspect `languages`, `defaultLanguage`, `translations` and the module's own `translations`. A site with only `lang` keeps literal braces and needs no dictionaries. When enabling localization, first check for a collection item already named `locale.yaml`. That filename becomes reserved for a dictionary.

Check `variants` in the site declaration. A build can publish an ordered subset such as `pocket: { locales: [fr] }`. Compare `npx zstro inspect --json --variant pocket` with the default inspection. With one published language, verify unprefixed paths and no language picker. With several, verify the entry uses the configured default when included or the first published tag otherwise. Check that switching languages retains the same sections, query and fragment. Keep the complete catalog for translation fallback, validation and submissions.

For localized sites, write a reference in the record, for example `title: "{pier}"`. In the shared `locale.yaml` beside `zstro.yaml`, use the declared tags with flat string keys.

```yaml
en:
  pier: Pilot Pier
  heading: "Visit {pier}"
fr:
  pier: Jetée des Pilotes
  heading: "Visiter {pier}"
```

Use the module's `locale.yaml` for local wording. One dictionary covers the whole collection across sources. Numbered items use the ordinary module folder's dictionary. Child modules have their own scopes. Use the shared dictionary for the site title, `ui.languageMenu` and `ui.close`. When automatic pages defer a module, include `ui.retry` in the shared dictionary for each language, for example `Retry` and `Réessayer`.

Each key checks the module then the shared dictionary in the requested language, then repeats in the default language. Nested phrases use the calling module's scope. If the whole phrase falls back, its terms resolve in the fallback language. Dots in keys are literal. Double braces such as `{{pier}}` display a literal reference.

For `std/code`, leave source text unchanged in the top-level `code` field of a module or record. Both `{pier}` and `{{pier}}` stay literal there. Translate the surrounding title and description normally. The shared dictionary accepts optional `ui.copyCode`, `ui.copied` and `ui.copyFallback` labels for the copy control and its feedback.

## Repair a diagnostic

Read `file` and `field` to find the use, then inspect the applicable dictionary paths. Follow `chain` to the failing `key`.

- `missing_translation` identifies a fallback. Add the intended value for `locale` in the appropriate scope. Check other uses of shared keys.
- `unresolved_translation` means every eligible lookup failed. Check spelling and supply the missing text.
- `translation_cycle` means a phrase eventually refers to itself. Break the loop at the appropriate definition.

After checking all languages, verify a deep link in the built site. With multiple languages, automatic routes use lowercase prefixes such as `/pt-br/`. Changing language with scripting enabled should keep the item fragment.
