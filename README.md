# superpermutation

`123121321` contains all six orders of 1, 2, 3 as consecutive characters: 123, 231, 312, 213, 132, 321. Such a string is a **superpermutation**. How short can it be?

This repository answers the question for five symbols by a full search in TypeScript: the minimum is **153**, and there are exactly **8** strings of that length up to renaming the symbols. The proof that 152 is not enough runs in your browser in a few seconds. It also writes down short strings for up to 14 symbols, which is the "Haruhi problem": watch 14 episodes in every possible order.

Demo: https://sen.ltd/portfolio/superpermutation/

![screenshot](assets/screenshot.png)

## Results

| symbols | shortest known | proved minimum? | here |
|---|---|---|---|
| 3 | 9 | yes | searched |
| 4 | 33 | yes | searched |
| 5 | 153 | yes (Ben Chaffin, 2014) | searched again, the same 8 strings |
| 6 | 872 (Robin Houston, 2014) | no, at least 867 | table for up to 90 wasted symbols |
| 7 | 5,905 (2026, according to Wikipedia) | no, at least 5,884 | 5,908 by Egan's construction |
| 14 | 93,924,230,411 (Greg Egan, 2018) | no, at least 93,884,313,611 | generated symbol by symbol |

Compared with the files of the [superpermutators project](https://github.com/superpermutators/superperm) (`tools/verify.mts`, no differences):

- the 8 strings for five symbols;
- the most permutations for each number of wasted symbols: all of n = 5, and n = 6 up to 90 (their table goes to 115);
- for n = 6, the full lists of best strings: 90 lists, 2,101 strings;
- 1,060 published strings with 872 characters, read and found complete.

Egan's string was checked permutation by permutation up to 12 symbols.

## How it works

**Wasted symbols.** After the first n − 1 symbols, each new symbol either completes a new permutation or is wasted. A string with all 120 orders of five symbols and w wasted ones has 4 + 120 + w characters. So "153 is the minimum" means "28 wasted symbols are not enough".

**Chaffin's method** (`src/chaffin.ts`). For w = 0, 1, 2, … find `best[w]`, the most permutations a string can contain with w wasted symbols. The earlier values prune the later searches: with p permutations so far and r wasted symbols left, the total is at most p + `best[r]`.

**A second bound.** Permutations that follow each other without waste are rotations of one another. Each new rotation class costs at least one wasted symbol, so with r left only the r fullest classes can still count.

**Ask only for 120.** For w = 28 the search does not need the exact maximum (118), only whether 120 is possible. That takes 2.6 million search nodes instead of 61 million.

**Egan's construction** (`src/build.ts`). A local rule on the current permutation decides whether to append one symbol or two. It keeps one permutation in memory, so it can start the 93,924,230,411-episode list for n = 14.

## Run it

```sh
npm install
npm test                       # 11 tests, including the proof for 153
npm run dev                    # the page
node tools/census.mts 5 8 5    # five symbols, 8 threads: 15 s
node tools/census.mts 6 9 25   # six symbols, 9 threads, start no new row after 25 minutes
node tools/egan.mts 11         # check Egan's string for 11 symbols
tools/fetch-ref.sh && node tools/verify.mts   # compare with the published files
```

Measured on Node 26 on a 12-core Mac. Results are in `runs/`.

## License

MIT. © 2026 SEN LLC

<!-- sen-publish:links -->
## Links

- 🌐 Demo: https://sen.ltd/portfolio/superpermutation/
- 📝 記事: https://qiita.com/sen-ltd/items/fb54645ed7f213898d49
<!-- /sen-publish:links -->
