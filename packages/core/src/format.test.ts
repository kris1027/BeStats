import { describe, expect, it } from "vitest";

import {
  formatAirDate,
  formatAirSpan,
  formatCount,
  formatCountFull,
  formatEpisodeCount,
  formatGameReleaseDate,
  formatMonthYear,
  formatPersonalScore,
  formatReleaseDate,
  formatRuntime,
  formatShortDate,
  formatUsdCompact,
  formatVoteCount,
  formatVoteCountCompact,
  languageName,
  parseTmdbDate,
  seasonMetaParts,
  truncateAtWord,
} from "./format";

describe("formatRuntime · covers spec 0006 AC-3", () => {
  it("shows hours and minutes", () => {
    expect(formatRuntime(139)).toBe("2h 19m");
  });

  it("drops the hours under an hour", () => {
    expect(formatRuntime(45)).toBe("45m");
  });

  it("drops the minutes on the hour", () => {
    expect(formatRuntime(120)).toBe("2h");
    expect(formatRuntime(60)).toBe("1h");
  });
});

describe("formatVoteCount · covers spec 0006 AC-7", () => {
  it("groups thousands with a comma", () => {
    expect(formatVoteCount(12345)).toBe("12,345 votes");
  });

  it("is singular at one", () => {
    expect(formatVoteCount(1)).toBe("1 vote");
  });

  it("is plural otherwise", () => {
    expect(formatVoteCount(2)).toBe("2 votes");
  });
});

describe("languageName · covers spec 0006 AC-5", () => {
  it("names a known language in English", () => {
    expect(languageName("fr")).toBe("French");
    expect(languageName("ja")).toBe("Japanese");
  });

  it("falls back to the code when the runtime does not know it", () => {
    expect(languageName("xx")).toBe("xx");
    expect(languageName("not a code")).toBe("not a code");
  });
});

describe("truncateAtWord · covers spec 0006 AC-12", () => {
  it("returns text that fits unchanged", () => {
    expect(truncateAtWord("Short.", 160)).toBe("Short.");
    const exact = "a".repeat(160);
    expect(truncateAtWord(exact, 160)).toBe(exact);
  });

  it("cuts at a word boundary and stays within the limit", () => {
    const text =
      "A ticking-time-bomb insomniac and a slippery soap salesman channel primal male aggression into a shocking new form of therapy.";
    const result = truncateAtWord(text, 40);
    expect(result.length).toBeLessThanOrEqual(40);
    expect(result).toBe("A ticking-time-bomb insomniac and a…");
  });

  it("trims trailing punctuation before the ellipsis", () => {
    expect(truncateAtWord("One two, three four five", 10)).toBe("One two…");
  });

  it("cuts text one character over the limit", () => {
    const text = `${"word ".repeat(32)}x`;
    expect(text.length).toBe(161);

    const result = truncateAtWord(text, 160);

    expect(result.length).toBeLessThanOrEqual(160);
    expect(result.endsWith("word…")).toBe(true);
  });

  it("treats a newline as a word boundary", () => {
    expect(truncateAtWord("First line\nsecond line", 15)).toBe("First line…");
  });

  it("cuts hard when there is no whitespace to cut at", () => {
    const result = truncateAtWord("x".repeat(200), 160);
    expect(result).toBe(`${"x".repeat(159)}…`);
    expect(result.length).toBe(160);
  });
});

describe("formatPersonalScore · covers spec 0007 AC-10", () => {
  it("reads Not rated when there is no score, never zero", () => {
    expect(formatPersonalScore(null)).toBe("Not rated");
  });

  it.each([
    [1, "1"],
    [8, "8"],
    [10, "10"],
  ])("shows the integer score %s with no decimal", (value, expected) => {
    expect(formatPersonalScore(value)).toBe(expected);
  });

  it("rounds a calculated average to one decimal for display only", () => {
    expect(formatPersonalScore(7.25)).toBe("7.3");
    expect(formatPersonalScore(6.666)).toBe("6.7");
  });

  it("keeps a one decimal average that rounds to a whole number as x.0", () => {
    // 7.96 is an average, not an integer score, so it keeps the decimal that
    // tells the two apart.
    expect(formatPersonalScore(7.96)).toBe("8.0");
  });
});

describe("formatAirSpan · covers spec 0009 AC-4", () => {
  const span = (
    firstAirYear: number | null,
    lastAirYear: number | null,
    status: string,
  ) => formatAirSpan({ firstAirYear, lastAirYear, status });

  it("closes the span for an ended or canceled show", () => {
    expect(span(2008, 2013, "Ended")).toBe("2008–2013");
    expect(span(2019, 2020, "Canceled")).toBe("2019–2020");
  });

  it("shows one year when it ended the year it began", () => {
    expect(span(2016, 2016, "Ended")).toBe("2016");
  });

  it("stays open while something has aired and it has not ended", () => {
    expect(span(2011, 2024, "Returning Series")).toBe("2011–present");
    expect(span(2011, 2024, "")).toBe("2011–present");
  });

  it("shows only the first year when nothing has aired", () => {
    expect(span(2027, null, "Planned")).toBe("2027");
    expect(span(2027, null, "Ended")).toBe("2027");
  });

  it("is absent with no first air year", () => {
    expect(span(null, 2013, "Ended")).toBeNull();
  });

  it("compares the status exactly", () => {
    expect(span(2008, 2013, "ended")).toBe("2008–present");
  });
});

describe("formatEpisodeCount · covers spec 0009 AC-7", () => {
  it("counts in words", () => {
    expect(formatEpisodeCount(0)).toBe("No episodes listed yet");
    expect(formatEpisodeCount(1)).toBe("1 episode");
    expect(formatEpisodeCount(13)).toBe("13 episodes");
  });
});

describe("seasonMetaParts · covers spec 0009 AC-7", () => {
  it("joins the year and the count, leaving a missing year out", () => {
    expect(seasonMetaParts("2009-03-08", 13)).toEqual(["2009", "13 episodes"]);
    expect(seasonMetaParts(null, 0)).toEqual(["No episodes listed yet"]);
  });

  it("leaves out a year it cannot read rather than guessing one", () => {
    expect(seasonMetaParts("", 1)).toEqual(["1 episode"]);
    expect(seasonMetaParts("soon", 2)).toEqual(["2 episodes"]);
  });
});

describe("formatAirDate · covers spec 0009 AC-10", () => {
  it("formats TMDB's calendar date in en-US", () => {
    expect(formatAirDate("2013-03-03")).toBe("Mar 3, 2013");
    expect(formatAirDate("2008-01-20")).toBe("Jan 20, 2008");
  });

  it("never shifts the day with the server's timezone", () => {
    const original = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      expect(formatAirDate("2013-01-01")).toBe("Jan 1, 2013");
    } finally {
      process.env.TZ = original;
    }
  });

  it("is null for a missing or malformed date", () => {
    expect(formatAirDate(null)).toBeNull();
    expect(formatAirDate("")).toBeNull();
    expect(formatAirDate("2013")).toBeNull();
    expect(formatAirDate("2013-02-30")).toBeNull();
    expect(formatAirDate("not a date")).toBeNull();
  });

  it("keeps a year below 100 instead of reading it as 19xx", () => {
    expect(formatAirDate("0099-01-01")).toBe("Jan 1, 99");
  });
});

describe("formatShortDate · DD.MM.YYYY, always with the year", () => {
  it("pads the day and month and always prints the year", () => {
    expect(formatShortDate("2026-12-06")).toBe("06.12.2026");
    expect(formatShortDate("2026-01-01")).toBe("01.01.2026");
  });

  it("prints a past or future year the same way", () => {
    expect(formatShortDate("2027-02-03")).toBe("03.02.2027");
    expect(formatShortDate("2025-12-31")).toBe("31.12.2025");
  });

  it("prints the day TMDB wrote whatever the server's zone", () => {
    expect(formatShortDate("2026-10-01")).toBe("01.10.2026");
    expect(formatShortDate("2027-01-01")).toBe("01.01.2027");
  });

  it("is null for a missing or malformed date", () => {
    expect(formatShortDate(null)).toBeNull();
    expect(formatShortDate("2026-02-30")).toBeNull();
    expect(formatShortDate("2026")).toBeNull();
  });
});

describe("formatReleaseDate · covers spec 0020 AC-13", () => {
  it("gives the full date and the digits short date", () => {
    expect(formatReleaseDate("2027-02-03")).toEqual({
      fullDate: "Feb 3, 2027",
      shortDate: "03.02.2027",
    });
    expect(formatReleaseDate("2026-12-25")).toEqual({
      fullDate: "Dec 25, 2026",
      shortDate: "25.12.2026",
    });
  });

  it("is null for Date TBA", () => {
    expect(formatReleaseDate(null)).toBeNull();
  });
});

describe("parseTmdbDate · covers spec 0011 AC-3", () => {
  it("is UTC midnight of the day TMDB wrote", () => {
    expect(parseTmdbDate("2013-03-03")?.toISOString()).toBe(
      "2013-03-03T00:00:00.000Z",
    );
  });

  it("accepts a real leap day and refuses a false one", () => {
    expect(parseTmdbDate("2024-02-29")?.toISOString()).toBe(
      "2024-02-29T00:00:00.000Z",
    );
    expect(parseTmdbDate("2023-02-29")).toBeNull();
  });

  it.each([
    null,
    "",
    "2013-13-01",
    "2013-02-30",
    "2013-02-03T00:00:00Z",
    "13-02-03",
  ])("is null for %j", (value) => {
    expect(parseTmdbDate(value)).toBeNull();
  });

  it("keeps a year below 100 instead of reading it as 19xx", () => {
    expect(parseTmdbDate("0099-01-01")?.getUTCFullYear()).toBe(99);
  });
});

/** covers: spec 0022, AC-16 */
describe("formatUsdCompact", () => {
  it.each([
    [165_000_000, "$165M"],
    [1_500_000_000, "$1.5B"],
    [100_853_753, "$100.9M"],
    [63_000_000, "$63M"],
    [950, "$950"],
  ])("formats %d as %s", (amount, expected) => {
    expect(formatUsdCompact(amount)).toBe(expected);
  });
});

/** covers: spec 0027, AC-9 */
describe("formatMonthYear", () => {
  it("prints the short month and the year", () => {
    expect(formatMonthYear("2026-10-24T09:00:00+00:00")).toBe("Oct 2026");
  });

  it("uses the UTC month, whatever the offset written", () => {
    expect(formatMonthYear("2026-11-01T01:00:00+02:00")).toBe("Oct 2026");
  });

  it("returns null for a value that is not a date", () => {
    expect(formatMonthYear("not a date")).toBeNull();
  });
});

describe("formatGameReleaseDate · covers spec 0031 AC-10", () => {
  it.each([
    [{ precision: "day", date: "2020-03-20" }, "Mar 20, 2020"],
    [{ precision: "day", date: "2015-05-01" }, "May 1, 2015"],
    [{ precision: "month", date: "2020-03-31" }, "Mar 2020"],
    [{ precision: "year", date: "2027-12-31" }, "2027"],
    [{ precision: "quarter", year: 2027, quarter: 1 }, "Q1 2027"],
    [{ precision: "day", date: "2026-12-31" }, "Dec 31, 2026"],
    [{ precision: "month", date: "1998-01-15" }, "Jan 1998"],
    [{ precision: "quarter", year: 2026, quarter: 4 }, "Q4 2026"],
    [{ precision: "tba" }, "TBA"],
  ] as const)("formats %o as %s", (release, text) => {
    expect(formatGameReleaseDate(release)).toBe(text);
  });
});

describe("formatVoteCountCompact", () => {
  it("keeps small counts whole and compacts the rest to one decimal", () => {
    expect(formatVoteCountCompact(1)).toBe("1 vote");
    expect(formatVoteCountCompact(999)).toBe("999 votes");
    expect(formatVoteCountCompact(5575)).toBe("5.6K votes");
    expect(formatVoteCountCompact(19_300)).toBe("19.3K votes");
    expect(formatVoteCountCompact(40_978)).toBe("41K votes");
    expect(formatVoteCountCompact(999_960)).toBe("1M votes");
    expect(formatVoteCountCompact(1_234_567)).toBe("1.2M votes");
  });
});

describe("formatCount and formatCountFull · covers spec 0045 AC-9", () => {
  it("groups with commas below 10,000 and compacts from there", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(1)).toBe("1");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1234)).toBe("1,234");
    expect(formatCount(9999)).toBe("9,999");
    expect(formatCount(10_000)).toBe("10K");
    expect(formatCount(12_345)).toBe("12.3K");
    expect(formatCount(1_234_567)).toBe("1.2M");
  });

  it("moves from K to M where rounding would read 1000K", () => {
    expect(formatCount(999_949)).toBe("999.9K");
    expect(formatCount(999_950)).toBe("1M");
  });

  it("keeps every digit in the full form", () => {
    expect(formatCountFull(0)).toBe("0");
    expect(formatCountFull(100)).toBe("100");
    expect(formatCountFull(12_345)).toBe("12,345");
    expect(formatCountFull(1_234_567)).toBe("1,234,567");
  });
});
