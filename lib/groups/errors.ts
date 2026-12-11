/**
 * Errors shared by the group writes and the screens that show them. They live
 * apart from `lib/group-utils` because the test setup mocks that module as a
 * whole, and the screens still need the real class for `instanceof`.
 */

/**
 * A rename or delete touched no row and the group can no longer be read: it was
 * deleted, or you are no longer a member. Row-level security makes both cases
 * look the same, so the message does not claim which one (S19).
 */
export class GroupNotFoundError extends Error {
    constructor() {
        super('Este grupo ya no existe');
        this.name = 'GroupNotFoundError';
    }
}
