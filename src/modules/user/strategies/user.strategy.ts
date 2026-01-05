import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from '../../auth/strategies/jwt.strategy';
import { UserService } from '../user.service';
import { JwtPayload } from '../../shared/interfaces';
import { User } from '../entities/user.entity';

@Injectable()
export class UserStrategy extends JwtStrategy {
  constructor(
    configService: ConfigService,
    private readonly userService: UserService,
  ) {
    super(configService);
  }

  async validate(payload: JwtPayload): Promise<User> {
    const user = await this.userService.findOne(payload.sub);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    return user;
  }
}
