import { Router } from "express";
import { requireAuth, requireStaff } from "../../middlewares/auth.js";
import { accountLimiter, forgotPasswordLimiter, loginLimiter, registerLimiter, resendCodeLimiter, resendResetLimiter, resetPasswordLimiter, verifyCodeLimiter } from "../../middlewares/rateLimiters.js";
import { validate } from "../../middlewares/validate.js";
import { getMe, patchEmail, patchMe, patchPassword, postForgotPassword, postResendReset, postResetPassword, postLogin, postLogout, postRegister, postResendCode, postVerifyCode } from "./auth.controller.js";
import { changeEmailSchema, changePasswordSchema, forgotPasswordSchema, loginSchema, resendResetSchema, resetPasswordSchema, registerSchema, resendCodeSchema, updateMeSchema, verifyCodeSchema } from "./auth.schema.js";

export const authRouter = Router();

authRouter.post("/register", registerLimiter, validate({ body: registerSchema }), postRegister);
authRouter.post("/register/resend", resendCodeLimiter, validate({ body: resendCodeSchema }), postResendCode);
authRouter.post("/register/verify", verifyCodeLimiter, validate({ body: verifyCodeSchema }), postVerifyCode);
authRouter.post("/password/forgot", forgotPasswordLimiter, validate({ body: forgotPasswordSchema }), postForgotPassword);
authRouter.post("/password/forgot/resend", resendResetLimiter, validate({ body: resendResetSchema }), postResendReset);
authRouter.post("/password/reset", resetPasswordLimiter, validate({ body: resetPasswordSchema }), postResetPassword);
authRouter.post("/login", loginLimiter, validate({ body: loginSchema }), postLogin);
authRouter.post("/logout", postLogout);
authRouter.get("/me", requireAuth, getMe);
authRouter.patch("/me", requireAuth, validate({ body: updateMeSchema }), patchMe);
// Mon compte (15/11) : changer son mot de passe ou son email exige le mot de passe actuel.
authRouter.patch("/password", requireAuth, accountLimiter, validate({ body: changePasswordSchema }), patchPassword);
// L'email d'un client a été vérifié par un code (02/12) : seul le personnel peut changer le sien sans code.
authRouter.patch("/email", requireAuth, requireStaff, accountLimiter, validate({ body: changeEmailSchema }), patchEmail);
