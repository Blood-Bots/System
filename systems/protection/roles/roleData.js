function roleData(role) {
    return {
        name: role.name,
        color: role.color,
        hoist: role.hoist,
        permissions: role.permissions,
        mentionable: role.mentionable
    };
}

module.exports = { roleData };
