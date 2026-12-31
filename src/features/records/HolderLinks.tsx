import { Fragment } from 'react';
import { Link } from 'react-router';
import { holdersOf } from './presenters';
import type { RecordEvent } from './types';

/** Everybody who holds the record, each a link to their profile: `Hamilton, Alonso and Bottas`. */
export function HolderLinks({ event }: { event: RecordEvent }) {
  const holders = holdersOf(event);
  return holders.map((driver, i) => (
    <Fragment key={driver.ref}>
      {i === 0 ? '' : i === holders.length - 1 ? ' and ' : ', '}
      <Link className="reign-holder-link" to={`/drivers/${driver.ref}`}>
        {driver.name}
      </Link>
    </Fragment>
  ));
}
