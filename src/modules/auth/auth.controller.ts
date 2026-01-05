import { Controller, Post, Body, UseGuards, Get, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { SignupRequestDto } from './dto/signup.request.dto';
import { SignupResponseDto } from './dto/signup.response.dto';
import { LoginRequestDto } from './dto/login.request.dto';
import { LoginResponseDto } from './dto/login.response.dto';
import { ForgotPasswordRequestDto } from './dto/forgot-password.request.dto';
import { ResetPasswordRequestDto } from './dto/reset-password.request.dto';
import { GoogleTokenRequestDto } from './dto/google-token.request.dto';
import { Public } from '../shared/decorators';
import { plainToInstance } from 'class-transformer';
import { UserResponseDto } from '../user/dto/user.response.dto';

interface GoogleUser {
  user: {
    email: string;
    firstName: string;
    lastName: string;
    providerId: string;
  };
  accessToken: string;
  refreshToken: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('signup')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({
    status: 201,
    description: 'User registered successfully',
    type: SignupResponseDto,
  })
  @ApiResponse({ status: 409, description: 'User already exists' })
  async signup(@Body() signupDto: SignupRequestDto): Promise<SignupResponseDto> {
    const { user, accessToken } = await this.authService.signup(signupDto);

    return {
      accessToken,
      user: plainToInstance(UserResponseDto, user),
    };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, description: 'Login successful', type: LoginResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() loginDto: LoginRequestDto): Promise<LoginResponseDto> {
    const { user, accessToken } = await this.authService.login(loginDto);

    return {
      accessToken,
      user: plainToInstance(UserResponseDto, user),
    };
  }

  @Public()
  @Get('google')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Initiate Google OAuth login' })
  async googleAuth() {
    // Initiates the Google OAuth2 login flow
  }

  @Public()
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Google OAuth callback' })
  @ApiResponse({ status: 200, description: 'Google login successful', type: LoginResponseDto })
  async googleAuthRedirect(@Req() req: Request): Promise<LoginResponseDto> {
    const googleUser = req.user as unknown as GoogleUser;
    const { user, accessToken } = await this.authService.googleLogin(googleUser.user);

    return {
      accessToken,
      user: plainToInstance(UserResponseDto, user),
    };
  }

  @Public()
  @Post('google/token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify Google access token and login' })
  @ApiResponse({ status: 200, description: 'Google login successful', type: LoginResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid Google token' })
  async googleTokenLogin(@Body() googleTokenDto: GoogleTokenRequestDto): Promise<LoginResponseDto> {
    const { user, accessToken } = await this.authService.verifyGoogleToken(googleTokenDto);

    return {
      accessToken,
      user: plainToInstance(UserResponseDto, user),
    };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  @ApiResponse({ status: 200, description: 'Password reset email sent' })
  @ApiResponse({ status: 400, description: 'Invalid request' })
  async forgotPassword(
    @Body() forgotPasswordDto: ForgotPasswordRequestDto,
  ): Promise<{ message: string }> {
    await this.authService.forgotPassword(forgotPasswordDto);
    return { message: 'If the email exists, a password reset link has been sent' };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiResponse({ status: 200, description: 'Password reset successful' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async resetPassword(
    @Body() resetPasswordDto: ResetPasswordRequestDto,
  ): Promise<{ message: string }> {
    await this.authService.resetPassword(resetPasswordDto);
    return { message: 'Password has been reset successfully' };
  }
}
