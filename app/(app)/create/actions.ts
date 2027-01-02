"use server";

import { refresh } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { redeemCode } from "@/lib/access";
import * as commands from "@/lib/books/commands";
import * as pictures from "@/lib/books/pictures";
import * as consent from "@/lib/consent-records";
import { preparePdf } from "@/lib/books/print";
import { MAX_PHOTO_BYTES } from "@/lib/books/photo";
import { UserError } from "@/lib/errors";
import { report } from "@/lib/report";
import { requireUser } from "@/lib/session";

export type Result = { error?: string };

/** Signs the person in, runs the change, and turns failures into a message. */
async function run(work: (userId: string) => Promise<unknown>): Promise<Result> {
  const user = await requireUser();
  try {
    await work(user.id);
    return {};
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) return { error: error.message };
    await report("Something a visitor did failed", error);
    return { error: "Something went wrong on our side. Please try again." };
  } finally {
    refresh();
  }
}

export async function createBook(): Promise<Result> {
  let id = "";
  const result = await run(async (userId) => { id = await commands.createBook(userId); });
  if (id) redirect(`/create/${id}/cast`);
  return result;
}

export async function enterBookCode(form: FormData) {
  return run((userId) => redeemCode(userId, String(form.get("code") ?? "")));
}

export async function confirmAdult(form: FormData) {
  return run((userId) => consent.confirmAdult(userId, form.get("adult")));
}

export async function deleteBook(bookId: string) {
  return run((userId) => commands.deleteBook(userId, bookId));
}

export async function addCharacter(bookId: string, form: FormData) {
  return run(async (userId) => {
    const photo = form.get("photo");
    if (!(photo instanceof File) || photo.size === 0) throw new UserError("Please choose a photo.");
    if (photo.size > MAX_PHOTO_BYTES) throw new UserError("Please choose a photo under 10 MB.");
    const { name, type, pronouns, note } = Object.fromEntries(form);
    await commands.addCharacter(userId, bookId, { name, type, pronouns, note }, Buffer.from(await photo.arrayBuffer()), form.get("consent"));
  });
}

export async function removeCharacter(bookId: string, characterId: string) {
  return run((userId) => commands.removeCharacter(userId, bookId, characterId));
}

export async function writeStory(bookId: string, form: FormData): Promise<Result> {
  const { theme, ageRange, idea, dedication } = Object.fromEntries(form);
  const result = await run((userId) => commands.writeStory(userId, bookId, { theme, ageRange, idea, dedication }));
  if (!result.error) redirect(`/create/${bookId}/story`);
  return result;
}

export async function editTitle(bookId: string, title: string) {
  return run((userId) => commands.editTitle(userId, bookId, title));
}

export async function editPage(bookId: string, page: number, text: string) {
  return run((userId) => commands.editPage(userId, bookId, page, text));
}

export async function requestChange(bookId: string, wanted: string, page?: number) {
  return run((userId) => commands.requestChange(userId, bookId, wanted, page));
}

export async function approveStory(bookId: string): Promise<Result> {
  const result = await run((userId) => commands.approveStory(userId, bookId));
  if (!result.error) redirect(`/create/${bookId}/characters`);
  return result;
}

export async function editFinished(bookId: string, where: "title" | "dedication" | number, text: string) {
  return run((userId) => commands.editFinished(userId, bookId, where, text));
}

export async function reopenStory(bookId: string): Promise<Result> {
  const result = await run((userId) => commands.reopenStory(userId, bookId));
  if (!result.error) redirect(`/create/${bookId}/story`);
  return result;
}

export async function startOver(bookId: string): Promise<Result> {
  const result = await run((userId) => commands.startOver(userId, bookId));
  if (!result.error) redirect(`/create/${bookId}/cast`);
  return result;
}

export async function drawCharacters(bookId: string) {
  return run((userId) => pictures.drawCharacters(userId, bookId));
}

export async function approveSheet(bookId: string, characterId: string) {
  return run((userId) => pictures.approveSheet(userId, bookId, characterId));
}

export async function redrawSheet(bookId: string, characterId: string, note: string) {
  return run((userId) => pictures.redrawSheet(userId, bookId, characterId, note));
}

export async function drawBook(bookId: string): Promise<Result> {
  const result = await run((userId) => pictures.drawBook(userId, bookId));
  if (!result.error) redirect(`/create/${bookId}/pictures`);
  return result;
}

export async function retryPages(bookId: string) {
  return run((userId) => pictures.retryPages(userId, bookId));
}

export async function redrawPage(bookId: string, page: number, note: string) {
  return run((userId) => pictures.redrawPage(userId, bookId, page, note));
}

export async function chooseVersion(bookId: string, page: number, illustrationId: string) {
  return run((userId) => pictures.chooseVersion(userId, bookId, page, illustrationId));
}

export async function downloadPdf(bookId: string, file: string): Promise<Result & { url?: string }> {
  let url: string | undefined;
  const result = await run(async (userId) => { url = await preparePdf(userId, bookId, file); });
  return { ...result, url };
}
