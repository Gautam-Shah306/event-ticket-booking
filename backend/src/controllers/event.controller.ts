import type { Request, Response } from 'express';
import type { EventService } from '../services/event.service';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const parsed = createEventSchema.parse(req.body);
    const event = await this.eventService.createEvent(parsed);
    res.status(201).json({ event });
  };

  list = async (_req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.listUpcomingEvents();
    res.status(200).json({ events });
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const query = searchEventsQuerySchema.parse(req.query);
    const events = await this.eventService.searchUpcomingEvents(query);
    res.status(200).json({ events });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const parsed = updateEventSchema.parse(req.body);
    const event = await this.eventService.updateEvent(String(req.params.id), parsed);
    res.status(200).json({ event });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.eventService.deleteEvent(String(req.params.id));
    res.status(204).send();
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const { seats } = addSeatsSchema.parse(req.body);
    const event = await this.eventService.addSeats(String(req.params.id), seats);
    res.status(200).json({ event });
  };
}
