import { expect, test } from "bun:test"
import { findBadlistedUrls, sortByPriority } from "./build-categories.ts"

test("findBadlistedUrls flags manifest URLs listed in uBO badlists", () => {
	const badlists = [
		"# whitelisting lists",
		"https://easylist-downloads.adblockplus.org/exceptionrules.txt",
		"https://hosts-file.net/ad_servers.txt remove",
		"! not a url",
	].join("\n")
	const urls = [
		"https://easylist.to/easylist/easylist.txt",
		"https://easylist-downloads.adblockplus.org/exceptionrules.txt",
		"https://hosts-file.net/ad_servers.txt",
	]
	expect(findBadlistedUrls(urls, badlists)).toEqual([
		"https://easylist-downloads.adblockplus.org/exceptionrules.txt",
		"https://hosts-file.net/ad_servers.txt",
	])
})

test("sortByPriority builds main categories first and unlisted ones last", () => {
	expect(sortByPriority(["zz.txt", "hagezi.txt", "aa.txt", "privacy.txt", "ads.txt"])).toEqual([
		"ads.txt",
		"privacy.txt",
		"hagezi.txt",
		"aa.txt",
		"zz.txt",
	])
})
