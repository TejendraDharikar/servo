import type { Request, Response, NextFunction } from "express";
import type { UploadPhotoUseCase } from "../../application/use-cases/photos/upload-photo.use-case.js";
import { sendSuccess } from "../responses/api-response.helper.js";

export class PhotoController {
  constructor(private readonly deps: { uploadPhoto: UploadPhotoUseCase }) {}

  /** The body is the photo itself (not a form), so there is nothing to parse but bytes. */
  upload = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const bytes = Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : new Uint8Array();
      const data = await this.deps.uploadPhoto.execute({ bytes });
      sendSuccess(res, { statusCode: 201, message: "Photo uploaded.", data });
    } catch (error) {
      next(error);
    }
  };
}
