import { titleTrailers, trailerHeading } from "./trailer-card";

/** covers: prompts/more-trailers.md, decisions 1 and 5, R4 */
const A = { key: "aaaaaaaaaaa", name: "A" };
const B = { key: "bbbbbbbbbbb", name: "B" };

test("takes the trailers list, else an older server's one trailer", () => {
  expect(titleTrailers({ trailer: A, trailers: [A, B] })).toEqual([A, B]);
  expect(titleTrailers({ trailer: A, trailers: [] })).toEqual([A]);
  expect(titleTrailers({ trailer: A })).toEqual([A]);
  expect(titleTrailers({ trailer: null, trailers: [] })).toEqual([]);
  expect(titleTrailers(undefined)).toEqual([]);
});

test("drops a key YouTube's link would refuse", () => {
  expect(
    titleTrailers({ trailer: null, trailers: [{ key: "bad", name: "x" }, B] }),
  ).toEqual([B]);
});

test("names the section for one trailer or several", () => {
  expect(trailerHeading(1)).toBe("Trailer");
  expect(trailerHeading(3)).toBe("Trailers");
});
