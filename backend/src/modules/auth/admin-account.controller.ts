import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { AdminAccountService } from './admin-account.service';
import { AdminOnly, CurrentUser, type AuthUser, type AuthedRequest } from '../../common/auth';
import { zodBody } from '../../common/http';

const updateAccountSchema = z.object({
  fullName: z.string().min(2, 'نام و نام خانوادگی باید دست‌کم ۲ نویسه باشد').max(100, 'نام و نام خانوادگی بیش از حد طولانی است').optional(),
  // null or empty string clears the email; anything else must be an address.
  email: z.union([z.literal(''), z.string().email('نشانی ایمیل معتبر نیست').max(254), z.null()]).optional(),
  notifySms: z.boolean().optional(),
  notifyEmail: z.boolean().optional(),
});
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'گذرواژه فعلی را وارد کنید'),
  newPassword: z.string().min(10, 'گذرواژه جدید باید دست‌کم ۱۰ نویسه باشد').max(200, 'گذرواژه جدید بیش از حد طولانی است'),
});

/**
 * The signed-in admin's own account page. @AdminOnly on the class; every
 * handler is scoped to the presenting admin — no id parameters except the
 * session family to revoke (checked against ownership in the service).
 */
@ApiTags('admin')
@ApiBearerAuth()
@AdminOnly()
@Controller('admin/account')
export class AdminAccountController {
  constructor(@Inject(AdminAccountService) private readonly account: AdminAccountService) {}

  @Get()
  @ApiOperation({ summary: 'حساب کاربری مدیر واردشده (مشخصات، نقش، دسترسی‌ها، تنظیمات اعلان)' })
  get(@CurrentUser() user: AuthUser) {
    return this.account.getAccount(user);
  }

  @Patch()
  @ApiOperation({ summary: 'ویرایش مشخصات و تنظیمات اعلان مدیر واردشده' })
  update(
    @CurrentUser() user: AuthUser,
    @Body(zodBody(updateAccountSchema)) body: z.infer<typeof updateAccountSchema>,
    @Req() req: AuthedRequest,
  ) {
    return this.account.updateAccount(user, body, req.ip);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password') @HttpCode(200)
  @ApiOperation({ summary: 'تغییر گذرواژه مدیر (همه نشست‌ها باطل می‌شوند)' })
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body(zodBody(changePasswordSchema)) body: z.infer<typeof changePasswordSchema>,
    @Req() req: AuthedRequest,
  ) {
    return this.account.changePassword(user, body, req.ip);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'نشست‌های فعال مدیر واردشده' })
  sessions(@CurrentUser() user: AuthUser) {
    return this.account.listSessions(user);
  }

  @Delete('sessions/:familyId')
  @ApiOperation({ summary: 'باطل‌کردن یک نشست مدیر واردشده' })
  revokeSession(
    @CurrentUser() user: AuthUser,
    @Param('familyId') familyId: string,
    @Req() req: AuthedRequest,
  ) {
    return this.account.revokeSession(user, familyId, req.ip);
  }

  @Post('sessions/revoke-others') @HttpCode(200)
  @ApiOperation({ summary: 'باطل‌کردن همه نشست‌ها به‌جز نشست جاری' })
  revokeOthers(@CurrentUser() user: AuthUser, @Req() req: AuthedRequest) {
    return this.account.revokeOtherSessions(user, req.ip);
  }

  @Post('sessions/revoke-all') @HttpCode(200)
  @ApiOperation({ summary: 'باطل‌کردن همه نشست‌ها (خروج از همه دستگاه‌ها)' })
  revokeAll(@CurrentUser() user: AuthUser, @Req() req: AuthedRequest) {
    return this.account.revokeAllSessions(user, req.ip);
  }

  @Get('login-history')
  @ApiOperation({ summary: 'تاریخچه ورود مدیر واردشده (۲۰ ورود اخیر)' })
  loginHistory(@CurrentUser() user: AuthUser) {
    return this.account.loginHistory(user);
  }

  @Get('activity')
  @ApiOperation({ summary: 'فعالیت‌های اخیر مدیر واردشده (۲۰ مورد اخیر)' })
  activity(@CurrentUser() user: AuthUser) {
    return this.account.activity(user);
  }
}
