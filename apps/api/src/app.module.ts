import { Module } from '@nestjs/common';
import { PrismaModule } from './db/prisma.service.ts';
import { HealthController } from './health.controller.ts';
import { ActivitiesModule } from './modules/activities/activities.module.ts';
import { AuthModule } from './modules/auth/auth.module.ts';
import { CatalogsModule } from './modules/catalogs/catalogs.module.ts';
import { DashboardModule } from './modules/dashboard/dashboard.module.ts';
import { DocumentsModule } from './modules/documents/documents.module.ts';
import { EnrollmentsModule } from './modules/enrollments/enrollments.module.ts';
import { EvaluationModule } from './modules/evaluation/evaluation.module.ts';
import { EvidenceModule } from './modules/evidence/evidence.module.ts';
import { FeedbackModule } from './modules/feedback/feedback.module.ts';
import { GroupsModule } from './modules/groups/groups.module.ts';
import { HomeworkModule } from './modules/homework/homework.module.ts';
import { JournalModule } from './modules/journal/journal.module.ts';
import { MessagesModule } from './modules/messages/messages.module.ts';
import { NotificationsModule } from './modules/notifications/notifications.module.ts';
import { PeopleModule } from './modules/people/people.module.ts';
import { PlansModule } from './modules/plans/plans.module.ts';
import { ReportsModule } from './modules/reports/reports.module.ts';
import { RatingsModule } from './modules/ratings/ratings.module.ts';
import { SchoolsModule } from './modules/schools/schools.module.ts';
import { UsersModule } from './modules/users/users.module.ts';

@Module({
  imports: [
    PrismaModule, AuthModule, UsersModule, CatalogsModule, PeopleModule, SchoolsModule, PlansModule, EnrollmentsModule, GroupsModule, ActivitiesModule,
    HomeworkModule, JournalModule, EvidenceModule, DocumentsModule, FeedbackModule, EvaluationModule, NotificationsModule, MessagesModule, DashboardModule, ReportsModule, RatingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
