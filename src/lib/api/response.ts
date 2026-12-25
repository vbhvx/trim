import { jsonSuccess } from "@/lib/api-response";

/** Aliases so the account-flow routes read the same as the rest of the API: one response envelope for the app. */
export { jsonError as errorResponse, handleApiError } from "@/lib/api-response";
export const successResponse = <T,>(data: T, status = 200) => jsonSuccess(data, undefined, status);
