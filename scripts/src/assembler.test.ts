import { expect, test } from "bun:test"
import { assemble, collectBadfilteredHosts, createSharedDedup } from "./assembler.ts"

function source(url: string, content: string) {
	return { url, content, error: null, isHosts: false }
}

test("assemble drops plain subdomain rules covered by a plain parent rule in the same list", () => {
	const results = [
		source("a", ["||ads.example.com^", "||x.y.tracker.net^", "||kept.badfiltered.org^"].join("\n")),
		source("b", ["||example.com^", "||tracker.net^", "||ads.example.com^$third-party", "||badfiltered.org^", "||badfiltered.org^$badfilter"].join("\n")),
	]
	const { lines, stats } = assemble(["a", "b"], results)
	const rules = lines.filter((line) => line.startsWith("||"))
	expect(rules).toEqual([
		"||kept.badfiltered.org^",
		"||example.com^",
		"||tracker.net^",
		"||ads.example.com^$third-party",
		"||badfiltered.org^",
		"||badfiltered.org^$badfilter",
	])
	expect(stats.coveredByParent).toBe(2)
})

test("assemble keeps subdomain rules whose parent is badfiltered by a list outside this category", () => {
	const results = [source("a", ["||example.com^", "||ads.example.com^"].join("\n"))]
	const { lines } = assemble(["a"], results, [], undefined, createSharedDedup(new Set(["example.com"])))
	expect(lines.filter((line) => line.startsWith("||"))).toEqual(["||example.com^", "||ads.example.com^"])
})

test("assemble skips rules an earlier category already kept, except exceptions", () => {
	const shared = createSharedDedup(new Set())
	assemble(["a"], [source("a", ["||example.com^", "||ad.net^$script", "@@||cdn.net^", "site.pl#@#.ad"].join("\n"))], [], undefined, shared)
	const second = source("b", ["||ads.example.com^", "||ad.net^$script", "@@||cdn.net^", "site.pl#@#.ad", "||own.org^"].join("\n"))
	const third = source("c", "||ad.net^$script")
	const { lines, stats } = assemble(["b", "c"], [second, third], [], undefined, shared)
	expect(lines.filter((line) => !line.startsWith("!") && line !== "" && !line.startsWith("["))).toEqual([
		"@@||cdn.net^",
		"site.pl#@#.ad",
		"||own.org^",
	])
	expect(stats.coveredByParent).toBe(1)
	expect(stats.keptByEarlierCategory).toBe(1)
})

test("assemble drops a rule inside !#if when the same rule already ships unconditionally", () => {
	const unconditional = source("a", "email.tracker.com$image")
	const conditional = source("b", ["!#if (!adguard_ext_safari)", "email.tracker.com$image", "!#endif", "!#if ext_ublock", "||ad.net^", "!#endif"].join("\n"))
	const shared = createSharedDedup(new Set())
	const { lines } = assemble(["a", "b"], [unconditional, conditional], [], undefined, shared)
	expect(lines.filter((line) => line.startsWith("!#") || (line !== "" && !line.startsWith("!") && !line.startsWith("[")))).toEqual([
		"email.tracker.com$image",
		"!#if ext_ublock",
		"||ad.net^",
		"!#endif",
	])
	const later = assemble(["c"], [conditional], [], undefined, shared)
	expect(later.lines.some((line) => line.startsWith("email."))).toBe(false)
})

test("collectBadfilteredHosts finds plain badfiltered hosts in raw sources", () => {
	const results = [
		source("a", ["||example.com^$badfilter", "||other.com^$third-party,badfilter", "||kept.com^"].join("\n")),
		{ url: "b", content: null, error: "down", isHosts: false },
	]
	expect([...collectBadfilteredHosts(results)]).toEqual(["example.com"])
})
