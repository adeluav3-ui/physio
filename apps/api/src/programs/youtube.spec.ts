import { exerciseUpsertSchema, youTubeId } from "@physio/shared";

describe("youTubeId", () => {
    it.each([
        ["zjrtioV9Zao", "zjrtioV9Zao"],
        ["https://youtube.com/shorts/zjrtioV9Zao?si=kfUOVjt_aXTClai1", "zjrtioV9Zao"],
        ["https://youtu.be/pAps-PUqwv0?si=abc", "pAps-PUqwv0"],
        ["https://www.youtube.com/watch?v=WEqmxYiiV74&t=10s", "WEqmxYiiV74"],
        ["https://www.youtube.com/watch?feature=share&v=WEqmxYiiV74", "WEqmxYiiV74"],
        ["https://www.youtube-nocookie.com/embed/OtgQDv7u1TM?rel=0", "OtgQDv7u1TM"],
        ["  https://m.youtube.com/shorts/OtgQDv7u1TM  ", "OtgQDv7u1TM"],
    ])("reads %s", (input, id) => expect(youTubeId(input)).toBe(id));

    it.each([[""], [null], [undefined], ["https://vimeo.com/123456789"], ["not a video"], ["https://youtu.be/tooShort"]])(
        "rejects %p", (input) => expect(youTubeId(input as string | null | undefined)).toBeNull());
});

describe("exercise video input (admin save)", () => {
    const parse = (videoUrl: unknown) => exerciseUpsertSchema.partial().safeParse({ videoUrl });

    it("stores a YouTube link as its video ID", () => {
        const r = parse("https://youtube.com/shorts/zjrtioV9Zao?si=x");
        expect(r.success && r.data.videoUrl).toBe("zjrtioV9Zao");
    });

    it("accepts a bare video ID (what the admin screen sends)", () => {
        const r = parse("zjrtioV9Zao");
        expect(r.success && r.data.videoUrl).toBe("zjrtioV9Zao");
    });

    it("treats an empty value or null as removing the video", () => {
        for (const v of ["", null]) {
            const r = parse(v);
            expect(r.success).toBe(true);
            expect(r.success && r.data.videoUrl).toBeNull();
        }
    });

    it("rejects a link that is not YouTube", () => {
        expect(parse("https://vimeo.com/123456789").success).toBe(false);
    });
});
