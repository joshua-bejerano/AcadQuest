import { z } from "zod";
export const gradingFields = {
  points: z.number().min(0.000001).max(10000).optional(),
  feedback: z.string().max(2000).optional(),
  caseSensitive: z.boolean().optional(),
  fractions: z.array(z.number().positive().max(100)).max(20).optional(),
  answerFeedback: z.array(z.string().max(2000)).max(20).optional(),
};
