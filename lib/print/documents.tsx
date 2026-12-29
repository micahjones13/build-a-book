/* eslint-disable jsx-a11y/alt-text -- these are PDF images, which have no alt text */
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { BLEED, COVER, SAFETY, TRIM } from "./format";
import { clean, fitText, FONT_FILES, headingFont, LINE_HEIGHT, type FontName } from "./text";

for (const [family, src] of Object.entries(FONT_FILES)) Font.register({ family, src });
// Children's books don't hyphenate. Only a "word" too long for any line is split.
Font.registerHyphenationCallback((word) => (word.length > 30 ? word.match(/.{1,20}/gu)! : [word]));

export type PrintBook = {
  title: string;
  dedication: string | null;
  /** Who the story stars, in order. */
  names: string[];
  /** JPEG. */
  cover: Buffer;
  /** Exactly ten. The pictures are JPEG. */
  scenes: { text: string; picture: Buffer }[];
};

const INK = "#2b2140";
const PAPER = "#fffdf7";
const YELLOW = "#ffc93c";
const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
});
const list = new Intl.ListFormat("en");
const starring = (names: string[]) => `A story starring ${list.format(names)}`;

/** Text at the largest size that fits its box, so nothing spills onto a new page. */
function Fitted({ children, font, width, height, max }: { children: string; font: FontName; width: number; height: number; max: number }) {
  // The library lets a line run slightly past its column, so the column is
  // narrower than the box, which would otherwise cut the last letter off.
  const fit = fitText(children, font, { width: width - 24, height }, max);
  const style = { width: fit.width, textAlign: "center", color: INK, fontFamily: font, lineHeight: LINE_HEIGHT, fontSize: fit.size } as const;
  // One block per line: a line break inside a block would be set in Helvetica,
  // which is not embedded, and printers refuse files with missing fonts.
  return (
    <View style={[styles.center, { width, height, overflow: "hidden" }]}>
      {clean(children).split("\n").map((line, i) => <Text key={i} style={style}>{line.trim() || " "}</Text>)}
    </View>
  );
}

/** One page. The fixed inner box keeps its contents from ever starting another. */
function Canvas({ width, height, color, children }: { width: number; height: number; color: string; children?: ReactNode }) {
  return <Page size={[width, height]}><View style={[styles.center, { width, height, overflow: "hidden", backgroundColor: color }]}>{children}</View></Page>;
}

function Sheet({ bleed, color = PAPER, children }: { bleed: number; color?: string; children?: ReactNode }) {
  const size = TRIM + 2 * bleed;
  return <Canvas width={size} height={size} color={color}>{children}</Canvas>;
}

/** The 24 inside pages. Page 1 is a right-hand page, so words land on the left and pictures on the right. */
function insidePages({ title, dedication, names, scenes }: PrintBook, bleed: number) {
  const width = TRIM - 2 * SAFETY;
  return [
    <Sheet key="title" bleed={bleed} color={YELLOW}>
      <Fitted font={headingFont(title)} width={width} height={220} max={54}>{title}</Fitted>
      <Fitted font="NunitoBold" width={width} height={70} max={20}>{starring(names)}</Fitted>
    </Sheet>,
    <Sheet key="about" bleed={bleed}>
      <Fitted font="Nunito" width={360} height={160} max={13}>
        {"This book was made with Build-a-Book.\n\nThe story and pictures were created with AI, from photos and ideas chosen by the family who made it."}
      </Fitted>
    </Sheet>,
    <Sheet key="dedication" bleed={bleed}>
      {dedication
        ? <Fitted font="Nunito" width={400} height={300} max={24}>{dedication}</Fitted>
        : (
          <>
            <Fitted font="Fredoka" width={400} height={60} max={24}>This book belongs to</Fitted>
            <View style={{ width: 300, marginTop: 50, borderBottomWidth: 2, borderBottomColor: INK }} />
          </>
        )}
    </Sheet>,
    ...scenes.flatMap(({ text, picture }, i) => [
      <Sheet key={`words-${i}`} bleed={bleed}><Fitted font="Nunito" width={464} height={width} max={26}>{text}</Fitted></Sheet>,
      <Sheet key={`picture-${i}`} bleed={bleed}><Image src={picture} style={[styles.fill, { objectFit: "cover" }]} /></Sheet>,
    ]),
    <Sheet key="end" bleed={bleed} color={YELLOW}><Fitted font="Fredoka" width={width} height={100} max={54}>The End</Fitted></Sheet>,
  ];
}

function Front({ title, cover }: PrintBook) {
  const width = TRIM - 2 * COVER.safety;
  return (
    <View style={[styles.center, { width: TRIM, height: TRIM }]}>
      <Fitted font={headingFont(title)} width={width} height={112} max={44}>{title}</Fitted>
      <View style={{ marginTop: 14, padding: 4, borderRadius: 18, backgroundColor: INK }}>
        <Image src={cover} style={{ width: 368, height: 368, borderRadius: 14, objectFit: "cover" }} />
      </View>
    </View>
  );
}

function Back({ names }: PrintBook) {
  const width = TRIM - 2 * COVER.safety;
  return (
    <View style={[styles.center, { width: TRIM, height: TRIM }]}>
      <Fitted font="NunitoBold" width={width} height={120} max={24}>{starring(names)}</Fitted>
      <Fitted font="Fredoka" width={width} height={40} max={16}>Build-a-Book</Fitted>
    </View>
  );
}

const info = (book: PrintBook) => ({ title: clean(book.title), creator: "Build-a-Book", producer: "Build-a-Book" });

/** The three files we make. */
export const DOCUMENTS = {
  /** To read or print at home: the front cover and every page, at finished size. */
  book: (book) => (
    <Document {...info(book)} pageLayout="singlePage">
      <Sheet bleed={0} color={YELLOW}><Front {...book} /></Sheet>
      {insidePages(book, 0)}
    </Document>
  ),
  /** For the printer, with extra picture around the edges to trim off. */
  interior: (book) => <Document {...info(book)}>{insidePages(book, BLEED)}</Document>,
  cover: (book) => (
    <Document {...info(book)}>
      <Canvas width={COVER.width} height={COVER.height} color={YELLOW}>
        <View style={{ position: "absolute", top: COVER.top, left: COVER.backLeft }}><Back {...book} /></View>
        <View style={{ position: "absolute", top: COVER.top, left: COVER.frontLeft }}><Front {...book} /></View>
      </Canvas>
    </Document>
  ),
} satisfies Record<string, (book: PrintBook) => ReactNode>;

export type PrintFile = keyof typeof DOCUMENTS;

export const renderPdf = (file: PrintFile, book: PrintBook) => renderToBuffer(DOCUMENTS[file](book));
