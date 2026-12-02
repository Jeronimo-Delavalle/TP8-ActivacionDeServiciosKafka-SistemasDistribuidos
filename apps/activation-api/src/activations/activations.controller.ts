import { Controller, Post, Get, Param, Body, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { ActivationsService } from './activations.service';
import {
  CreateActivationDto,
  ActivationResponseDto,
  ActivationDetailDto,
  SimulateFailureMode,
} from '@activation-poc/contracts';

@Controller('activations')
export class ActivationsController {
  private readonly logger = new Logger(ActivationsController.name);

  constructor(private readonly activationsService: ActivationsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async createActivation(
    @Body() createActivationDto: CreateActivationDto,
  ): Promise<ActivationResponseDto> {
    this.logger.log(`Recibida solicitud de activación: ${JSON.stringify(createActivationDto)}`);

    const { activationId, status } = await this.activationsService.createActivation(
      createActivationDto.customerId,
      createActivationDto.planId,
      createActivationDto.simulateFailure ?? SimulateFailureMode.NONE,
    );

    return {
      activationId,
      status,
      message: 'Activación iniciada. Consulte el estado via WebSocket o GET /activations/:id',
    };
  }

  // Importante: esta ruta va ANTES de @Get(':id'), si no "customer" se interpreta como id.
  @Get('customer/:customerId')
  async getActivationsByCustomer(@Param('customerId') customerId: string): Promise<ActivationDetailDto[]> {
    const activations = await this.activationsService.findByCustomerId(customerId);
    return activations.map((a) => ({
      activationId: a._id,
      customerId: a.customerId,
      planId: a.planId,
      status: a.status,
      simulateFailure: a.simulateFailure,
      steps: a.steps,
      history: a.history,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    }));
  }

  @Get(':id')
  async getActivation(@Param('id') id: string): Promise<ActivationDetailDto | null> {
    const activation = await this.activationsService.findById(id);
    if (!activation) return null;

    return {
      activationId: activation._id,
      customerId: activation.customerId,
      planId: activation.planId,
      status: activation.status,
      simulateFailure: activation.simulateFailure,
      steps: activation.steps,
      history: activation.history,
      createdAt: activation.createdAt.toISOString(),
      updatedAt: activation.updatedAt.toISOString(),
    };
  }
}
