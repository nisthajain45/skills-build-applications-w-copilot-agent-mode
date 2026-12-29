import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = { name: string; mascot?: string; members?: string[] };

export default function Teams() {
  const [teams, setTeams] = useState<Team[]>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    getJson<{ teams: Team[] }>('/api/teams')
      .then(({ teams: result }) => {
        if (active) setTeams(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Unable to load teams.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Teams</h2>
        <p>Manage teams and members.</p>
        {error ? (
          <p role="alert">Unable to load teams: {error}</p>
        ) : teams === undefined ? (
          <p role="status">Loading teams...</p>
        ) : teams.length === 0 ? (
          <p role="status">No teams yet.</p>
        ) : (
          <ul>
            {teams.map((team, index) => (
              <li key={`${team.name}-${index}`}>
                <strong>{team.name}</strong>
                {team.mascot && <span> (Mascot: {team.mascot})</span>}
                {team.members && team.members.length > 0 && <p>Members: {team.members.join(', ')}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
