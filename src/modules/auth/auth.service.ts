import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../user/user.service';
import { MailService } from '../mail/mail.service';
import { SignupRequestDto } from './dto/signup.request.dto';
import { LoginRequestDto } from './dto/login.request.dto';
import { ForgotPasswordRequestDto } from './dto/forgot-password.request.dto';
import { ResetPasswordRequestDto } from './dto/reset-password.request.dto';
import { GoogleTokenRequestDto } from './dto/google-token.request.dto';
import { User } from '../user/entities/user.entity';
import { JwtPayload } from '../shared/interfaces';
import { UserRole, AuthProvider } from '../shared/enums';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  async signup(signupDto: SignupRequestDto): Promise<{ user: User; accessToken: string }> {
    const existingUser = await this.userService.findByEmail(signupDto.email);

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const user = await this.userService.create({
      email: signupDto.email,
      password: signupDto.password,
      firstName: signupDto.firstName,
      lastName: signupDto.lastName,
      roles: [UserRole.USER],
      provider: AuthProvider.LOCAL,
    });

    const accessToken = this.generateToken(user);

    try {
      await this.mailService.sendWelcomeEmail(user.email, user.firstName || 'User');
    } catch (error) {
      console.error('Failed to send welcome email:', error);
    }

    return { user, accessToken };
  }

  async login(loginDto: LoginRequestDto): Promise<{ user: User; accessToken: string }> {
    const user = await this.userService.findByEmail(loginDto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await user.comparePassword(loginDto.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('User account is inactive');
    }

    const accessToken = this.generateToken(user);

    return { user, accessToken };
  }

  async googleLogin(googleUser: {
    email: string;
    firstName: string;
    lastName: string;
    providerId: string;
  }): Promise<{ user: User; accessToken: string }> {
    let user = await this.userService.findByProviderAndId(
      AuthProvider.GOOGLE,
      googleUser.providerId,
    );

    if (!user) {
      user = await this.userService.findByEmail(googleUser.email);

      if (user) {
        throw new ConflictException('Email already exists with different provider');
      }

      user = await this.userService.create({
        email: googleUser.email,
        firstName: googleUser.firstName,
        lastName: googleUser.lastName,
        provider: AuthProvider.GOOGLE,
        providerId: googleUser.providerId,
        roles: [UserRole.USER],
        password: '',
      });

      try {
        await this.mailService.sendWelcomeEmail(user.email, user.firstName || 'User');
      } catch (error) {
        console.error('Failed to send welcome email:', error);
      }
    }

    const accessToken = this.generateToken(user);

    return { user, accessToken };
  }

  async verifyGoogleToken(
    googleTokenDto: GoogleTokenRequestDto,
  ): Promise<{ user: User; accessToken: string }> {
    try {
      // Use Google's tokeninfo endpoint to verify the access token
      const response = await fetch( // eslint-disable-line
        `https://www.googleapis.com/oauth2/v3/userinfo?access_token=${googleTokenDto.access_token}`,
      );

      if (!response.ok) {
        throw new UnauthorizedException('Invalid Google access token');
      }

      const googleUserInfo = await response.json();

      if (!googleUserInfo.email) {
        throw new UnauthorizedException('Failed to get user email from Google');
      }

      // Use existing googleLogin method with verified user info
      return await this.googleLogin({
        email: googleUserInfo.email,
        firstName: googleUserInfo.given_name || '',
        lastName: googleUserInfo.family_name || '',
        providerId: googleUserInfo.sub,
      });
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof ConflictException) {
        throw error;
      }
      throw new UnauthorizedException('Google token verification failed');
    }
  }

  async forgotPassword(forgotPasswordDto: ForgotPasswordRequestDto): Promise<void> {
    const user = await this.userService.findByEmail(forgotPasswordDto.email);

    if (!user) {
      // Don't reveal that user doesn't exist
      return;
    }

    if (user.provider !== AuthProvider.LOCAL) {
      throw new BadRequestException('Password reset is only available for local accounts');
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpires = new Date();
    resetTokenExpires.setHours(resetTokenExpires.getHours() + 1); // Token valid for 1 hour

    // Save token to user
    await this.userService.updateResetToken(user.id, resetToken, resetTokenExpires);

    // Send email
    try {
      await this.mailService.sendPasswordResetEmail(
        user.email,
        user.firstName || 'User',
        resetToken,
      );
    } catch (error) {
      console.error('Failed to send password reset email:', error);
      throw new Error('Failed to send password reset email');
    }
  }

  async resetPassword(resetPasswordDto: ResetPasswordRequestDto): Promise<void> {
    const user = await this.userService.findByResetToken(resetPasswordDto.token);

    if (!user) {
      throw new NotFoundException('Invalid or expired reset token');
    }

    if (!user.resetPasswordExpires || user.resetPasswordExpires < new Date()) {
      throw new BadRequestException('Reset token has expired');
    }

    // Update password and clear reset token
    await this.userService.updatePassword(user.id, resetPasswordDto.newPassword);
  }

  private generateToken(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roles: user.roles,
    };

    return this.jwtService.sign(payload);
  }
}
