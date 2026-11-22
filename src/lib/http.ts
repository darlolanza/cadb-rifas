import { NextResponse } from "next/server";
import { currentAdmin } from "./supabase";
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
export async function guard() { return !!(await currentAdmin()); }
