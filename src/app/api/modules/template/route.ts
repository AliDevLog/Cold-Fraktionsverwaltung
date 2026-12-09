import { NextRequest } from "next/server";
import {
  handleTemplateGet,
  handleTemplatePost,
} from "@/modules/_template/api-route-example";

export async function GET() {
  return handleTemplateGet();
}

export async function POST(req: NextRequest) {
  return handleTemplatePost(req);
}
