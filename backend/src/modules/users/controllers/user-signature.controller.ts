import {
    Controller,
    Get,
    Post,
    Delete,
    Param,
    UseGuards,
    UseInterceptors,
    UploadedFile,
    Req,
    HttpCode,
    HttpStatus,
    BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { UserSignatureService } from '../services/user-signature.service';
import { UserSignatureResponseDto } from '../dto/user-signature.dto';
import { Request } from 'express';

@ApiTags('User Signatures')
@ApiBearerAuth()
@Controller('users/:userId/signature')
@UseGuards(JWTAuthGuard)
export class UserSignatureController {
    constructor(private readonly signatureService: UserSignatureService) {}

    @Get()
    @ApiOperation({ summary: 'Get user current signature' })
    @ApiResponse({
        status: 200,
        description: 'Current signature retrieved successfully',
        type: UserSignatureResponseDto,
    })
    @ApiResponse({ status: 404, description: 'No current signature found' })
    async getUserSignature(@Param('userId') userId: string): Promise<UserSignatureResponseDto | null> {
        return await this.signatureService.getUserSignature(userId);
    }

    @Get('history')
    @ApiOperation({ summary: 'Get user signature history' })
    @ApiResponse({
        status: 200,
        description: 'Signature history retrieved successfully',
        type: [UserSignatureResponseDto],
    })
    async getUserSignatureHistory(@Param('userId') userId: string): Promise<UserSignatureResponseDto[]> {
        return await this.signatureService.getUserSignatureHistory(userId);
    }

    @Get(':signatureId')
    @ApiOperation({ summary: 'Get a specific signature by ID' })
    @ApiResponse({ status: 200, description: 'Signature retrieved successfully', type: UserSignatureResponseDto })
    @ApiResponse({ status: 404, description: 'Signature not found' })
    async getSignatureById(@Param('signatureId') signatureId: string): Promise<UserSignatureResponseDto | null> {
        return await this.signatureService.getSignatureById(signatureId);
    }

    @Post()
    @ApiOperation({ summary: 'Create or update user signature' })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'Signature image file (PNG/JPG, max 5MB)',
                },
            },
        },
    })
    @ApiResponse({ status: 200, description: 'Signature created/updated successfully', type: UserSignatureResponseDto })
    @ApiResponse({ status: 400, description: 'Invalid file or file too large' })
    @UseInterceptors(FileInterceptor('file'))
    async createOrUpdateSignature(
        @Param('userId') userId: string,
        @UploadedFile() file: Express.Multer.File,
        @Req() req: Request,
    ): Promise<UserSignatureResponseDto> {
        if (!file) {
            throw new BadRequestException('No file uploaded');
        }

        const ipAddress = req.ip || 'unknown';
        return await this.signatureService.createOrUpdateSignature(userId, file, ipAddress);
    }

    @Delete()
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Deactivate current user signature (preserves history)' })
    @ApiResponse({ status: 204, description: 'Current signature deactivated successfully' })
    @ApiResponse({ status: 404, description: 'No active signature found' })
    async deleteSignature(@Param('userId') userId: string, @Req() req: Request): Promise<void> {
        const ipAddress = req.ip || 'unknown';
        await this.signatureService.deleteSignature(userId, ipAddress);
    }

    @Delete('all')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Permanently delete all user signatures (WARNING: breaks historical documents)' })
    @ApiResponse({ status: 204, description: 'All signatures permanently deleted' })
    @ApiResponse({ status: 404, description: 'No signatures found' })
    async deleteAllSignatures(@Param('userId') userId: string, @Req() req: Request): Promise<void> {
        const ipAddress = req.ip || 'unknown';
        await this.signatureService.deleteAllSignatures(userId, ipAddress);
    }
}
