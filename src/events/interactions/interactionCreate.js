const { MessageFlags } = require('discord.js');
const { ERROR } = require('../../emojis');
const { createTicket, claimTicket, takeOverTicket, unclaimTicket, promptCloseModal, closeTicket } = require('../../handlers/ticket');
const { logError } = require('../../handlers/errorLog');

module.exports = {
    name: 'interactionCreate',
    async execute(interaction) {
        try {
            if (interaction.isChatInputCommand() || interaction.isContextMenuCommand()) {
                const command = interaction.client.commands.get(interaction.commandName);
                if (!command) return;
                await command.execute(interaction);
            }
            else if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_menu') {
                await createTicket(interaction);
            }
            else if (interaction.isButton()) {
                if (interaction.customId === 'ticket_claim') {
                    await claimTicket(interaction);
                } else if (interaction.customId === 'ticket_takeover') {
                    await takeOverTicket(interaction);
                } else if (interaction.customId === 'ticket_unclaim') {
                    await unclaimTicket(interaction);
                } else if (interaction.customId === 'ticket_close') {
                    await promptCloseModal(interaction);
                }
            }
            else if (interaction.isModalSubmit() && interaction.customId === 'close_modal') {
                await closeTicket(interaction);
            }
        } catch (err) {
            console.error('Interaction Error:', err);
            logError(interaction.client, `Interaction: ${interaction.commandName || interaction.customId || interaction.type}`, err);
            try {
                const message = `${ERROR} Something went wrong while handling that interaction. Please try again.`;
                if (interaction.deferred || interaction.replied) {
                    await interaction.followUp({ content: message, flags: MessageFlags.Ephemeral });
                } else if (interaction.isRepliable && interaction.isRepliable()) {
                    await interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
                }
            } catch (followErr) {
                console.error('Failed to send interaction error message:', followErr);
            }
        }
    }
};
