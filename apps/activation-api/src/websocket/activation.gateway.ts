import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ActivationDocument } from '../activations/activation.schema';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/activations',
})
export class ActivationGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ActivationGateway.name);
  private clientRooms = new Map<string, Set<string>>();

  handleConnection(client: Socket): void {
    this.logger.log(`Cliente conectado: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Cliente desconectado: ${client.id}`);
    const rooms = this.clientRooms.get(client.id);
    if (rooms) {
      rooms.forEach((room) => client.leave(room));
      this.clientRooms.delete(client.id);
    }
  }

  @SubscribeMessage('subscribeActivation')
  handleSubscribeActivation(
    @ConnectedSocket() client: Socket,
    @MessageBody() activationId: string,
  ): { event: string; data: { activationId: string } } {
    client.join(`activation:${activationId}`);
    
    if (!this.clientRooms.has(client.id)) {
      this.clientRooms.set(client.id, new Set());
    }
    this.clientRooms.get(client.id)!.add(`activation:${activationId}`);
    
    this.logger.log(`Cliente ${client.id} suscrito a activación ${activationId}`);
    return { event: 'subscribed', data: { activationId } };
  }

  async emitActivationUpdate(activationId: string, activation: ActivationDocument): Promise<void> {
    const room = `activation:${activationId}`;
    const data = this.serializeActivation(activation);
    
    this.server.to(room).emit('activationUpdate', data);
    this.logger.debug(`Actualización enviada a room ${room}: ${activation.status}`);
  }

  private serializeActivation(activation: ActivationDocument): any {
    return {
      activationId: activation._id,
      customerId: activation.customerId,
      planId: activation.planId,
      status: activation.status,
      simulateFailure: activation.simulateFailure,
      steps: activation.steps,
      history: activation.history,
      createdAt: activation.createdAt,
      updatedAt: activation.updatedAt,
    };
  }
}