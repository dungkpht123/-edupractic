import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { currentUser } from '../../common/context.ts';
import { Id } from '../../common/dto.ts';
import { Access, EVERYONE, OFFICE } from '../auth/access.ts';
import { ContactDto } from '../users/users.dto.ts';
import { CreateLecturerDto, CreateMentorDto, CreateStudentDto, LecturerDto, LecturersExportQuery, LecturersQuery, MentorDto, MentorsExportQuery, MentorsQuery, NextStudentCodeQuery, ProfileDto, StudentDto, StudentsExportQuery, StudentsQuery } from './people.dto.ts';
import { PeopleService } from './people.service.ts';

@Controller()
export class PeopleController {
  constructor(private readonly people: PeopleService) {}

  @Access('ADMIN', ...EVERYONE) @Get('profile') profile() { return this.people.profile(); }
  @Access('ADMIN', ...EVERYONE) @Patch('profile') updateProfile(@Body() dto: ProfileDto) { return this.people.updateProfile(dto); }

  // The two routes with "me" come first, otherwise "me" would be read as an id.
  @Access('STUDENT') @Get('students/me') myRecord() { return this.people.student(currentUser().id); }
  @Access('STUDENT') @Patch('students/me/contact') updateMyContact(@Body() dto: ContactDto) { return this.people.updateMyContact(dto); }
  @Access(...OFFICE) @Get('students') students(@Query() query: StudentsQuery) { return this.people.students(query); }
  @Access(...OFFICE) @Get('students/export') exportStudents(@Query() query: StudentsExportQuery) { return this.people.exportStudents(query); }
  @Access('MANAGER') @Get('students/next-code') nextStudentCode(@Query() query: NextStudentCodeQuery) { return this.people.nextStudentCode(query.classId); }
  @Access('MANAGER') @Post('students') createStudent(@Body() dto: CreateStudentDto) { return this.people.createStudent(dto); }
  @Access(...OFFICE, 'STUDENT') @Get('students/:id') student(@Id() id: string) { return this.people.student(id); }
  @Access('MANAGER') @Patch('students/:id') updateStudent(@Id() id: string, @Body() dto: StudentDto) { return this.people.updateStudent(id, dto); }

  @Access(...OFFICE) @Get('lecturers') lecturers(@Query() query: LecturersQuery) { return this.people.lecturers(query); }
  @Access(...OFFICE) @Get('lecturers/export') exportLecturers(@Query() query: LecturersExportQuery) { return this.people.exportLecturers(query); }
  @Access('MANAGER') @Get('lecturers/next-code') nextLecturerCode() { return this.people.nextLecturerCode(); }
  @Access('MANAGER') @Post('lecturers') createLecturer(@Body() dto: CreateLecturerDto) { return this.people.createLecturer(dto); }
  @Access('MANAGER') @Patch('lecturers/:id') updateLecturer(@Id() id: string, @Body() dto: LecturerDto) { return this.people.updateLecturer(id, dto); }

  @Access(...OFFICE) @Get('mentors') mentors(@Query() query: MentorsQuery) { return this.people.mentors(query); }
  @Access(...OFFICE) @Get('mentors/export') exportMentors(@Query() query: MentorsExportQuery) { return this.people.exportMentors(query); }
  @Access('MANAGER') @Get('mentors/next-code') nextMentorUsername() { return this.people.nextMentorUsername(); }
  @Access('MANAGER') @Post('mentors') createMentor(@Body() dto: CreateMentorDto) { return this.people.createMentor(dto); }
  @Access('MANAGER') @Patch('mentors/:id') updateMentor(@Id() id: string, @Body() dto: MentorDto) { return this.people.updateMentor(id, dto); }
}
