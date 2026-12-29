import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isObjectIdString(value: unknown): value is string {
  return typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
}

function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw badRequest('Activity payload must be an object');

  const { userId, teamId, type, minutes } = input;
  if (
    !isObjectIdString(userId) ||
    !isObjectIdString(teamId) ||
    typeof type !== 'string' ||
    type.trim().length === 0 ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    throw badRequest('Activity requires valid userId, teamId, type, and positive minutes');
  }

  const [user, team] = await Promise.all([
    User.exists({ _id: userId }),
    Team.exists({ _id: teamId }),
  ]);
  if (!user || !team) throw badRequest('Activity userId and teamId must reference existing records');

  return Activity.create({
    user: userId,
    team: teamId,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw badRequest('Team payload must be an object');

  const { name, mascot } = input;
  const members = input.members ?? [];
  if (
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    typeof mascot !== 'string' ||
    mascot.trim().length === 0 ||
    !Array.isArray(members) ||
    !members.every(isObjectIdString)
  ) {
    throw badRequest('Team requires a name, mascot, and valid member IDs');
  }

  const memberIds = members;
  const existingMemberCount = await User.countDocuments({ _id: { $in: memberIds } });
  if (existingMemberCount !== new Set(memberIds).size) {
    throw badRequest('Team member IDs must reference existing users');
  }

  return Team.create({ name, mascot, members: memberIds });
}

export async function getLeaderboard() {
  const totals = await Team.aggregate<{ teamName: string; totalPoints: number }>([
    {
      $lookup: {
        from: Activity.collection.name,
        localField: '_id',
        foreignField: 'team',
        as: 'activities',
      },
    },
    { $addFields: { totalPoints: { $sum: '$activities.points' } } },
    { $sort: { totalPoints: -1, _id: 1 } },
    { $project: { _id: 0, teamName: '$name', totalPoints: 1 } },
  ]);

  return totals.map(({ teamName, totalPoints }, index) => ({
    teamName,
    totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

  const recentActivities = await Activity.find({ user: user._id })
    .sort({ occurredAt: -1 })
    .limit(5)
    .lean();
  const focusCandidates = [user.fitnessGoal, ...recentActivities.map(({ type }) => type)]
    .filter((focus, index, focuses) => focus.trim().length > 0 && focuses.indexOf(focus) === index);
  const priority = new Map(focusCandidates.map((focus, index) => [focus, index]));
  const workouts = await Workout.find({ focus: { $in: focusCandidates } }).lean();

  return workouts
    .sort((left, right) =>
      (priority.get(left.focus) ?? focusCandidates.length) -
      (priority.get(right.focus) ?? focusCandidates.length),
    )
    .map((workout) => {
      const activity = recentActivities.find(({ type }) => type === workout.focus);
      return {
        ...workout,
        reason: workout.focus === user.fitnessGoal
          ? `Recommended to support your ${workout.focus} goal.`
          : `Recommended based on your recent ${activity?.type ?? 'activity'} activity.`,
      };
    });
}

export { User };
