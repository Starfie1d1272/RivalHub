import { notFound, problem } from "@/lib/public-api/http";

function missing() {
  return problem(404, notFound().message);
}

export {
  missing as GET,
  missing as POST,
  missing as PUT,
  missing as PATCH,
  missing as DELETE,
  missing as OPTIONS,
};
