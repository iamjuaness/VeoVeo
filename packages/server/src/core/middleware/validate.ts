import { Request, Response, NextFunction } from "express";

export const validate = (schema: any) => (req: Request, res: Response, next: NextFunction) => {
  try {
    // use the parsed result: unknown keys are stripped and types normalised
    const parsed = schema.parse({ body: req.body });
    if (parsed?.body !== undefined) req.body = parsed.body;
    next();
  } catch (err: any) {
    return res.status(400).json({
      errors: err.errors || err.issues || []
    });
  }
};
